import json
from django.http import FileResponse, Http404, JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST
from .models import ContactMessage, SyncState
from .resume_service import get_resume_pdf_path
from .services import fetch_github_profile, fetch_github_repos


@require_GET
def home(request):
    return render(request, "portfolio/index.html")


@require_GET
def health(request):
    repos_state = SyncState.objects.filter(key="github_repos").first()
    return JsonResponse({
        "status": "ok",
        "service": "AmirSaeedGolbazi Portfolio API",
        "time": timezone.now().isoformat(),
        "last_github_sync": repos_state.updated_at.isoformat() if repos_state else None,
    })


@require_GET
def projects(request):
    force = request.GET.get("refresh") in ("1", "true", "yes")
    return JsonResponse(fetch_github_repos(force_refresh=force))


@require_GET
def github_profile(request):
    force = request.GET.get("refresh") in ("1", "true", "yes")
    return JsonResponse(fetch_github_profile(force_refresh=force))


@require_GET
def resume_pdf(request, lang="en"):
    pdf_path = get_resume_pdf_path(lang=lang)
    if not pdf_path.exists():
        raise Http404("Resume not found")
    filename = "AmirSaeedGolbazi-Resume-FA.pdf" if lang == "fa" else "AmirSaeedGolbazi-Resume-EN.pdf"
    return FileResponse(open(pdf_path, "rb"), as_attachment=True, filename=filename, content_type="application/pdf")


@csrf_exempt
@require_POST
def contact(request):
    try:
        body = json.loads(request.body.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "Invalid JSON body."}, status=400)

    name = (body.get("name") or "").strip()
    email = (body.get("email") or "").strip()
    message = (body.get("message") or "").strip()

    if not name or not email or not message or "@" not in email:
        return JsonResponse({"ok": False, "error": "Please provide valid name, email, and message."}, status=400)

    record = ContactMessage.objects.create(name=name, email=email, message=message)
    return JsonResponse({
        "ok": True,
        "id": record.id,
        "created_at": record.created_at.isoformat(),
    }, status=201)
