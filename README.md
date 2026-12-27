# Amir Saeed Golbazi — Personal Portfolio (Django)

A clean, bilingual (FA/EN), dark/light Django portfolio with live GitHub repository syncing, an auto-sliding full-width project spotlight, and dynamically updated Persian & English PDF resumes.

## Project Structure

```text
.
├── manage.py
├── requirements.txt
├── config/                 # Django settings, root URLs, WSGI
├── portfolio/              # Main app (models, GitHub sync, resume PDF builder, views, URLs)
├── templates/
│   ├── portfolio/
│   │   └── index.html
│   └── resume/
│       ├── resume_fa.html
│       └── resume_en.html
└── static/
    ├── css/styles.css
    ├── js/data.js
    ├── js/main.js
    ├── img/avatar.png
    └── resume/
        ├── AmirSaeedGolbazi-Resume-FA.pdf
        └── AmirSaeedGolbazi-Resume-EN.pdf
```

## Run Locally

```powershell
python manage.py makemigrations portfolio
python manage.py migrate
python manage.py runserver 8000
```

Open `http://127.0.0.1:8000/` in your browser.
