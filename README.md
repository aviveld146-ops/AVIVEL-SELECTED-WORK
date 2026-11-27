# אביב־אל דוידי · מבחר עבודות

אתר תיק עבודות נוסף עם חמש קטגוריות ו־22 פרויקטים. כל פרויקט מוצג פתוח בתוך הקטגוריה שלו. כולל צפייה מוגדלת בתמונות, סרטונים עם בקרי ניגון, קומיקס וטקסט המחזה המלא.

## Local preview

```sh
python -m http.server 4174 --bind 127.0.0.1 --directory portfolio
```

The publishable site is in `portfolio/`. Content and asset references are in `portfolio/content.json`; no build or runtime dependencies are required. Images are optimized WebP files and videos load only when played.

Project introductions, contribution notes and per-project layouts are in `portfolio/project-notes.json`. Related images are arranged in proportional rows without cropping; the assorted collection uses a staggered layout and the comic follows a single reading column. Hebrew typography uses self-hosted Rubik headings and Assistant body text, with their SIL Open Font Licenses in `portfolio/fonts/`.

## Deployment

The GitHub Actions workflow publishes `portfolio/` to GitHub Pages on pushes to `main`. `publish-github.py` performs the initial repository setup through the existing Git Credential Manager login without storing credentials. Run it with `--status` to inspect publication.

`prepare-assets.py` records the original asset selection. It requires Pillow and the original local portfolio folder. Video posters were extracted locally with FFmpeg.
