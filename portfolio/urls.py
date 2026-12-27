from django.urls import path
from . import views

app_name = "portfolio"

urlpatterns = [
    path("", views.home, name="home"),
    path("api/health/", views.health, name="health"),
    path("api/projects/", views.projects, name="projects"),
    path("api/github/profile/", views.github_profile, name="github_profile"),
    path("api/contact/", views.contact, name="contact"),
    path("resume/fa/", views.resume_pdf, {"lang": "fa"}, name="resume_fa"),
    path("resume/en/", views.resume_pdf, {"lang": "en"}, name="resume_en"),
    # Keep direct .pdf URLs mapped to the dynamic builder too
    path("resume/AmirSaeedGolbazi-Resume-FA.pdf", views.resume_pdf, {"lang": "fa"}, name="resume_fa_pdf"),
    path("resume/AmirSaeedGolbazi-Resume-EN.pdf", views.resume_pdf, {"lang": "en"}, name="resume_en_pdf"),
]
