"""Publish the selected portfolio using the existing Git Credential Manager login.

Credentials stay in process memory and are never logged or written to disk.
"""
import json, subprocess, sys, urllib.request, urllib.error
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
OWNER = 'aviveld146-ops'
REPO = 'AVIVEL-SELECTED-WORK'
ROOT = Path(__file__).resolve().parent

def run(*args):
    result = subprocess.run(args, cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if result.returncode: raise RuntimeError(result.stderr)
    return result.stdout.strip()

result = subprocess.run(['git','credential-manager','get'], input='protocol=https\nhost=github.com\nusername='+OWNER+'\n\n',capture_output=True,text=True)
if result.returncode: raise RuntimeError('Could not access the existing GitHub login through Git Credential Manager.')
credential = dict(line.split('=',1) for line in result.stdout.splitlines() if '=' in line)
token = credential.get('password')
if not token: raise RuntimeError('No GitHub credential was returned.')

def api(path, method='GET', data=None):
    req = urllib.request.Request('https://api.github.com'+path, method=method, headers={'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Selected-Portfolio-Publisher'},data=json.dumps(data).encode() if data is not None else None)
    try:
        with urllib.request.urlopen(req,timeout=45) as response:
            body=response.read(); return json.loads(body) if body else {}
    except urllib.error.HTTPError as error:
        body=json.loads(error.read())
        raise RuntimeError(f'GitHub {method} {path}: {error.code} {body.get("message", "")}') from None

account=api('/user')
if account['login'].lower()!=OWNER.lower(): raise RuntimeError('The signed-in account does not match the existing portfolio owner.')
path=f'/repos/{OWNER}/{REPO}'
if '--status' in sys.argv:
    runs=api(path+'/actions/runs?per_page=1').get('workflow_runs',[])
    print(json.dumps({'runs':[{k:r[k] for k in ['id','status','conclusion','html_url']} for r in runs], 'pages':api(path+'/pages')},ensure_ascii=False))
    sys.exit(0)
try:
    repository=api(path)
except RuntimeError as error:
    if ': 404 ' not in str(error): raise
    repository=api('/user/repos','POST',{'name':REPO,'description':'אביב-אל דוידי · מבחר עבודות קופי, עיצוב ויצירה','private':False,'auto_init':False})
remote=run('git','remote','get-url','origin') if run('git','remote') else ''
if remote and remote != repository['clone_url']: raise RuntimeError('The local repository already points to another remote.')
if not remote: run('git','remote','add','origin',repository['clone_url'])
run('git','branch','-M','main')
run('git','add','portfolio','.github','.gitignore','README.md','prepare-assets.py','publish-github.py')
if run('git','status','--porcelain'):
    run('git','commit','-m','Build selected portfolio with five open galleries')
run('git','-c','credential.helper=manager','push','-u','origin','main')
try:
    pages=api(path+'/pages')
    if pages.get('build_type')!='workflow': api(path+'/pages','PUT',{'build_type':'workflow'})
except RuntimeError as error:
    if ': 404 ' not in str(error): raise
    pages=api(path+'/pages','POST',{'build_type':'workflow'})
print(json.dumps({'repository':repository['html_url'],'url':pages.get('html_url'),'commit':run('git','rev-parse','HEAD')},ensure_ascii=False))
