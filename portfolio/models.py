from django.db import models


class CachedRepo(models.Model):
    name = models.CharField(max_length=160, unique=True)
    full_name = models.CharField(max_length=220, blank=True)
    description = models.TextField(blank=True)
    html_url = models.URLField(max_length=400)
    homepage = models.URLField(max_length=400, blank=True)
    language = models.CharField(max_length=80, blank=True)
    stars = models.PositiveIntegerField(default=0)
    forks = models.PositiveIntegerField(default=0)
    topics = models.JSONField(default=list, blank=True)
    pushed_at = models.CharField(max_length=64, blank=True)
    synced_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-pushed_at", "name"]

    def to_dict(self):
        return {
            "name": self.name,
            "full_name": self.full_name,
            "description": self.description,
            "html_url": self.html_url,
            "homepage": self.homepage,
            "language": self.language or "Code",
            "stars": self.stars,
            "forks": self.forks,
            "topics": self.topics or [],
            "pushed_at": self.pushed_at,
        }


class SyncState(models.Model):
    key = models.CharField(max_length=80, unique=True)
    payload = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)


class ContactMessage(models.Model):
    name = models.CharField(max_length=120)
    email = models.EmailField()
    message = models.TextField(max_length=3000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
