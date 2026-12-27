import html
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from django.conf import settings
from .services import fetch_github_repos

CURATED_REPO_NAMES = {
    "dastpardaz_shop",
    "kheyr-secure-messenger",
    "dast-pardaz",
    "ai-chatbot",
    "library-management",
}


def _find_browser():
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        shutil.which("google-chrome"),
        shutil.which("chromium"),
        shutil.which("msedge"),
    ]
    for c in candidates:
        if c and os.path.exists(c):
            return c
    return None


def _build_extra_projects_html(repos, lang="en"):
    excluded_lower = {name.lower() for name in getattr(settings, "EXCLUDED_REPOS", set())}
    extras = [
        r for r in repos
        if (r.get("name") or "").lower() not in CURATED_REPO_NAMES
        and (r.get("name") or "").lower() not in excluded_lower
    ]
    if not extras:
        return ""
    blocks = []
    for r in extras:
        name = html.escape(r.get("name") or "")
        lang_tag = html.escape(r.get("language") or "Code")
        desc = html.escape(
            r.get("description")
            or ("مخزن زنده دریافت‌شده از GitHub" if lang == "fa" else "Live open-source repository synced from GitHub.")
        )
        url = html.escape(r.get("html_url") or "")
        blocks.append(
            f"""
    <div class="item">
      <div class="item-head">
        <span class="item-title">{name}</span>
        <span class="item-meta ltr">{lang_tag} · GitHub</span>
      </div>
      <ul>
        <li>{desc} (<span class="ltr">{url}</span>)</li>
      </ul>
    </div>"""
        )
    return "\n".join(blocks)


def get_resume_pdf_path(lang="en"):
    lang = "fa" if lang == "fa" else "en"
    base_dir = Path(settings.BASE_DIR)
    base_pdf = base_dir / "static" / "resume" / (
        "AmirSaeedGolbazi-Resume-FA.pdf" if lang == "fa" else "AmirSaeedGolbazi-Resume-EN.pdf"
    )
    base_html = base_dir / "templates" / "resume" / ("resume_fa.html" if lang == "fa" else "resume_en.html")

    sync = fetch_github_repos(force_refresh=False)
    repos = sync.get("repos") or []
    extra_html = _build_extra_projects_html(repos, lang=lang)

    if not extra_html:
        return base_pdf

    browser = _find_browser()
    if not browser or not base_html.exists():
        return base_pdf

    excluded_lower = {name.lower() for name in getattr(settings, "EXCLUDED_REPOS", set())}
    extra_key = "_".join(
        sorted(
            (r.get("name") or "").lower()
            for r in repos
            if (r.get("name") or "").lower() not in CURATED_REPO_NAMES
            and (r.get("name") or "").lower() not in excluded_lower
        )
    )
    out_dir = base_dir / "generated_resumes"
    out_dir.mkdir(parents=True, exist_ok=True)
    safe_key = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in extra_key)[:60]
    dynamic_pdf = out_dir / f"resume-{lang}-{safe_key}.pdf"
    if dynamic_pdf.exists():
        return dynamic_pdf

    raw_html = base_html.read_text(encoding="utf-8")
    avatar_uri = (base_dir / "static" / "img" / "avatar.png").resolve().as_uri()
    raw_html = raw_html.replace("../assets/avatar.png", avatar_uri).replace("/static/img/avatar.png", avatar_uri)

    marker = (
        "  </section>\n\n  <section>\n    <h2>مدارک و گواهینامه‌ها</h2>"
        if lang == "fa"
        else "  </section>\n\n  <section>\n    <h2>Verified Certifications</h2>"
    )
    if marker in raw_html:
        raw_html = raw_html.replace(marker, f"{extra_html}\n{marker}", 1)

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        tmp_html = tmp_path / f"resume-{lang}.html"
        tmp_profile = tmp_path / "profile"
        tmp_profile.mkdir(parents=True, exist_ok=True)
        tmp_html.write_text(raw_html, encoding="utf-8")

        subprocess.run(
            [
                browser,
                "--headless=new",
                "--disable-gpu",
                "--no-sandbox",
                f"--user-data-dir={tmp_profile}",
                "--no-pdf-header-footer",
                "--virtual-time-budget=8000",
                f"--print-to-pdf={dynamic_pdf}",
                tmp_html.resolve().as_uri(),
            ],
            check=False,
            timeout=30,
        )

    return dynamic_pdf if dynamic_pdf.exists() else base_pdf
