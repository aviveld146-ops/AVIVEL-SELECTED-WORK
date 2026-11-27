from pathlib import Path
from PIL import Image, ImageOps
import json, re, shutil, hashlib, sys

sys.stdout.reconfigure(encoding='utf-8')
SOURCE = Path(r'C:\ACC\תיק עבודות\Portfolio-GitHub-Pages')
OUT = Path(__file__).parent / 'portfolio'
(OUT / 'assets').mkdir(parents=True, exist_ok=True)
html = (SOURCE / 'index.html').read_text(encoding='utf-8-sig')
raw = html.split('const projects = [', 1)[1].split('].map(([title', 1)[0]
original = json.loads('[' + re.sub(r',\s*$', '', raw) + ']')
lookup = {row[2]: row for row in original}
copied = {}

def asset(relative):
    if relative in copied: return copied[relative]
    src = SOURCE / relative
    if not src.is_file(): raise FileNotFoundError(src)
    name = hashlib.sha256(relative.encode()).hexdigest()[:16]
    ext = src.suffix.lower()
    if ext in ['.png', '.jpg', '.jpeg', '.webp']:
        target = OUT / 'assets' / (name + '.webp')
        with Image.open(src) as im:
            im = ImageOps.exif_transpose(im)
            im.thumbnail((1800, 2200))
            im.save(target, 'WEBP', quality=88, method=4)
        width, height = im.size
        value = {'type': 'image', 'src': 'assets/' + target.name, 'width': width, 'height': height}
    else:
        target = OUT / 'assets' / (name + ext)
        shutil.copy2(src, target)
        value = {'type': 'video' if ext == '.mp4' else 'text', 'src': 'assets/' + target.name}
    copied[relative] = value
    return value

def project(slug, title, files=None, folder=None, description=''):
    folder = folder or 'media/projects/' + slug + '/'
    if files is None: files = lookup[slug][3]
    return {'id': slug, 'title': title, 'description': description,
            'items': [asset(folder + file) for file in files]}

def page(slug, title, description=''):
    text = (SOURCE / (slug + '.html')).read_text(encoding='utf-8-sig')
    paths = list(dict.fromkeys(re.findall(r'(?:src|data-full)=[\"\'](media/[^\"\'$]+)', text)))
    paths = [p for p in paths if not p.endswith('.svg')]
    return {'id': slug, 'title': title, 'description': description, 'items': [asset(p) for p in paths]}

copy = [page(s, t) for s, t in [('apropo','אפרופו'),('tinder','טינדר'),('marvel-one-in-nine','אחת מתשע'),('vote-2026','בחירות 2026'),('timberland','טימברלנד'),('backpacks',"תיקי מוצ׳ילה"),('mcdonalds','מקדונאלדס')]]
design = [project('golda-kawiaii-chaos','KAWIAII CHAOS'), page('oreo-swatch','OREO X SWATCH'),page('oreo','אוריאו'),project('nike','נייק'),project('misc','שונות')]
design[0]['items'].append(asset('media/projects/golda-kawiaii-chaos/kawiaii-chaos-teaser.mp4'))
personal = [project('comic','סימן לידה',description='חוברת קומיקס מקורית · הפרק הראשון'),page('pink-centipede','פינק סנטפיד'),project('two-worlds','שני עולמות',['two-pendants.png','pendant.png','azaorak.png','lumiel.png','azragor.png','avival.png','half-angel-half-demon.png'],folder='media/bonus/two-worlds/',description='עולם מקורי של מלאכים ושדים'),{'id':'the-pain-in-silence','title':'הכאב שבשקט','description':'מחזה מקורי · לקריאה מלאה','items':[asset('media/writing/the-pain-in-silence.txt')]}]
videos = [project('english-course','קורס אנגלית',['duolingo-waiter.mp4','duolingo-soldier.mp4','duolingo-work.mp4','duolingo-parents.mp4'],folder='media/videos/'),project('ikea','איקאה',['ikea-04-v2.mp4','ikea-ants.mp4','ikea-babies.mp4'],folder='media/videos/'),project('oreo-time','OREO TIME',['oreo-swatch-teaser.mp4'],folder='media/projects/oreo-swatch/'),project('sharks','כריש זה לא לברק',['shark-not-seabass-01.mp4','shark-not-seabass-02.mp4','shark-not-seabass-03.mp4'],folder='media/videos/')]
characters = [project('ikea-build-together','איקאה בונים ביחד',['asset-5.png','asset-6.png','asset-7-color.png','asset-8.png','character-portrait.png'],description='דמות מותג שמחברת בין אנשים'),project('adobe-brand-character','ADOBE BRAND CHARACTER',['asset-6.png','asset-8.png','asset-9.png','asset-10.png','asset-11.png','asset-12.png','asset-13.png','asset-14.png','asset-15.png','ad-photoshop.mp4','ad-after-effects.mp4','ad-premiere.mp4'],description='דמות אחת. אינסוף כלי יצירה.')]
categories = [{'id':i,'title':t,'intro':d,'projects':p} for i,t,d,p in [('copy','עבודות קופי','מילים, רעיונות וכל מה שביניהם.',copy),('design','עיצוב','רעיונות שקיבלו צורה.',design),('personal','שטויות שלי','עולמות, סיפורים ודברים שלא נשארו במגירה.',personal),('videos','סרטונים','רעיונות בתנועה.',videos),('characters','דמויות מותג','לתת לרעיון פנים ואופי.',characters)]]
portrait = asset('media/hero/avivel-multi-skill-hero-v2.png')
(OUT / 'content.json').write_text(json.dumps({'categories':categories,'portrait':portrait['src']},ensure_ascii=False,indent=2),encoding='utf-8')
(OUT / '.nojekyll').touch()
print(json.dumps({'projects':sum(len(c['projects']) for c in categories),'assets':len(copied),'size_mb':round(sum(p.stat().st_size for p in (OUT/'assets').iterdir())/1024/1024)},ensure_ascii=False))
