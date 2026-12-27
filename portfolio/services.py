from datetime import timedelta
import requests
from django.conf import settings
from django.utils import timezone
from .models import CachedRepo, SyncState

GITHUB_API_BASE = "https://api.github.com"
HEADERS = {
    "Accept": "application/vnd.github+json",
    "User-Agent": "AmirSaeedGolbazi-Portfolio/1.0",
}


def _github_headers():
    headers = dict(HEADERS)
    token = getattr(settings, "GITHUB_TOKEN", "")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _is_fresh(state):
    if not state:
        return False
    ttl = timedelta(seconds=settings.GITHUB_CACHE_TTL_SECONDS)
    return timezone.now() - state.updated_at < ttl


def fetch_github_repos(force_refresh=False):
    state = SyncState.objects.filter(key="github_repos").first()
    if not force_refresh and _is_fresh(state):
        repos = [r.to_dict() for r in CachedRepo.objects.all()]
        return {
            "source": "cache",
            "synced_at": state.updated_at.isoformat(),
            "count": len(repos),
            "repos": repos,
        }

    url = f"{GITHUB_API_BASE}/users/{settings.GITHUB_USERNAME}/repos?per_page=100&sort=updated"
    try:
        resp = requests.get(url, headers=_github_headers(), timeout=10)
        resp.raise_for_status()
        raw_repos = resp.json()
    except requests.RequestException as exc:
        repos = [r.to_dict() for r in CachedRepo.objects.all()]
        return {
            "source": "stale-cache" if repos else "unavailable",
            "error": str(exc),
            "synced_at": state.updated_at.isoformat() if state else None,
            "count": len(repos),
            "repos": repos,
        }

    seen_names = set()
    for item in raw_repos:
        if item.get("fork") or item.get("private"):
            continue
        name = item.get("name", "")
        if not name or name in settings.EXCLUDED_REPOS:
            continue
        seen_names.add(name)
        CachedRepo.objects.update_or_create(
            name=name,
            defaults={
                "full_name": item.get("full_name") or "",
                "description": item.get("description") or "",
                "html_url": item.get("html_url") or "",
                "homepage": item.get("homepage") or "",
                "language": item.get("language") or "Code",
                "stars": item.get("stargazers_count") or 0,
                "forks": item.get("forks_count") or 0,
                "topics": item.get("topics") or [],
                "pushed_at": item.get("pushed_at") or "",
            },
        )

    CachedRepo.objects.exclude(name__in=seen_names).delete()

    state, _ = SyncState.objects.update_or_create(
        key="github_repos",
        defaults={"payload": {"username": settings.GITHUB_USERNAME, "count": len(seen_names)}},
    )
    repos = [r.to_dict() for r in CachedRepo.objects.all()]
    return {
        "source": "github-live",
        "synced_at": state.updated_at.isoformat(),
        "count": len(repos),
        "repos": repos,
    }


def fetch_github_profile(force_refresh=False):
    state = SyncState.objects.filter(key="github_profile").first()
    if not force_refresh and _is_fresh(state) and state.payload:
        return {
            "source": "cache",
            "synced_at": state.updated_at.isoformat(),
            "profile": state.payload,
        }

    url = f"{GITHUB_API_BASE}/users/{settings.GITHUB_USERNAME}"
    try:
        resp = requests.get(url, headers=_github_headers(), timeout=10)
        resp.raise_for_status()
        data = resp.json()
        profile = {
            "login": data.get("login"),
            "name": data.get("name"),
            "company": data.get("company"),
            "location": data.get("location"),
            "bio": data.get("bio"),
            "public_repos": data.get("public_repos", 0),
            "followers": data.get("followers", 0),
            "following": data.get("following", 0),
            "html_url": data.get("html_url"),
            "blog": data.get("blog"),
            "updated_at": data.get("updated_at"),
        }
        state, _ = SyncState.objects.update_or_create(
            key="github_profile",
            defaults={"payload": profile},
        )
        return {
            "source": "github-live",
            "synced_at": state.updated_at.isoformat(),
            "profile": profile,
        }
    except requests.RequestException as exc:
        return {
            "source": "stale-cache" if (state and state.payload) else "unavailable",
            "error": str(exc),
            "synced_at": state.updated_at.isoformat() if state else None,
            "profile": state.payload if state else None,
        }
