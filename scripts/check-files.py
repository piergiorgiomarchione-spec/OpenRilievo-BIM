"""Offline repository checks. Run from root, writing the CSV outside of the tree."""
import base64,ast,csv,hashlib,io,json,re,subprocess,sys,urllib.parse as url
from pathlib import Path as P
from lxml import etree,html
import yaml,fitz
from PIL import Image,ImageSequence
root=P.cwd()
def run(*a,stdin=None):
 r=subprocess.run(a,input=stdin,capture_output=True,timeout=100)
 if r.returncode or (a[0]=='ffmpeg' and r.stderr):raise ValueError(r.stderr.decode(errors='replace')[:240])
def check(p,b):
 ext=p.suffix
 if not b: raise ValueError('vuoto')
 if ext in ['.jpg','.png','.gif','.webp']:
  with Image.open(p) as im:
   for fr in ImageSequence.Iterator(im):fr.load()
   return f'{im.width}×{im.height} · {getattr(im,"n_frames",1)} fotogrammi'
 if ext in ['.mp4','.webm']:
  run('ffmpeg','-nostdin','-v','error','-xerror','-threads','2','-i',str(p),'-f','null','-')
  return 'decodifica completa'
 if ext=='.pdf':
  with fitz.open(p) as doc:
   assert len(doc)
   for page in doc:page.get_pixmap(matrix=fitz.Matrix(.5,.5))
   return f'resa PDF · {len(doc)} pagine'
 if ext=='.zip':
  assert p.as_posix()=='docs/Kit_PA.zip'
  run(sys.executable,'scripts/kit-pa.py','--check')
  return 'kit verificato sui file originali'
 s=b.decode('utf-8-sig')
 if ext in ['.js','.mjs'] or p.name=='run-tests':
  run('node','--input-type=commonjs' if ext=='.js' else '--input-type=module','--check',stdin=b)
  if p.name=='27_ControlManage.js' and re.search(r'\son[a-z]+\s*=',s,re.I):raise ValueError('Evento HTML inline in ControlManage')
  return 'sintassi JS'
 if ext=='.py':ast.parse(s);return 'sintassi Python'
 if ext=='.sh':run('bash','-n',str(p));return 'sintassi Bash'
 if ext in ['.json','.webmanifest']:json.loads(s);return 'JSON'
 if ext=='.jsonl':
  for l in s.splitlines():json.loads(l)
  return f'JSONL · {len(s.splitlines())} righe'
 if ext=='.yml':yaml.safe_load(s);return 'YAML'
 if ext in ['.svg','.xml']:etree.fromstring(b,etree.XMLParser(resolve_entities=False,no_network=True));return 'XML'
 if ext=='.csv':
  rows=list(csv.reader(io.StringIO(s),delimiter=';' if s.splitlines()[0].count(';')>s.splitlines()[0].count(',') else ',',strict=True))
  assert len(set(map(len,rows)))==1,'colonne irregolari'
  return f'CSV · {len(rows)} righe'
 if ext=='.ifc':
  assert 'ISO-10303-21;' in s and 'END-ISO-10303-21;' in s
  rows=re.findall(r'^\s*#(\d+)\s*=',s,re.M)
  assert rows and len(set(rows))==len(rows),'ID STEP duplicati'
  assert not set(re.findall(r'#(\d+)',re.sub("'(?:[^']|'')*'","",s)))-set(rows),'riferimenti STEP mancanti'
  return f'STEP · {len(rows)} ID e riferimenti'
 if ext=='.html':
  if p.name=='tail.html':assert '</html>' in s;return 'chiusura HTML'
  if p.as_posix()=='src/landing.html':
   version=json.loads(P('src/manifest.json').read_text(encoding='utf8'))['version']
   s=s.replace('__OR_VERSION__',version.removeprefix('v'))
  doc=html.fromstring(s)
  ids=doc.xpath('//@id')
  bad=[x for x in set(ids) if ids.count(x)>1]
  base=P('.') if p.parent.name=='src' else p.parent
  for x in doc.xpath('//a/@href|//img/@src|//video/@poster|//video/@src|//source/@src|//link/@href|//script/@src'):
   u=url.urlsplit(x)
   if u.scheme or u.netloc:continue
   path=base/url.unquote(u.path) if not u.path.startswith('/') else P(u.path[1:])
   if u.path and not path.exists():bad.append(x)
   if not u.path and u.fragment and u.fragment not in ids and p.parent.name!='src':bad.append(x)
  if bad:raise ValueError(str(bad[:15]))
  for policy in doc.xpath('//meta[@http-equiv="Content-Security-Policy"]/@content'):
   if 'sha256-' in policy and "script-src-attr 'unsafe-inline'" not in policy:
    if any(re.match('^on[a-z]+$',k,re.I) for e in doc.iter() for k in e.attrib):raise ValueError('Evento inline incompatibile con la CSP')
  for e in doc.xpath('//script[not(@src) and (not(@type) or @type="text/javascript" or @type="module")]'):
   if e.text:
    run('node','--check',stdin=e.text.encode())
    if p.parent.name!='src' and 'sha256-' in s:
     digest=base64.b64encode(hashlib.sha256(e.text.encode()).digest()).decode()
     assert 'sha256-'+digest in s,'CSP dello script non corrispondente'
  return 'HTML · ID, riferimenti locali e script'
 if ext=='.css':
  depth=0
  for c in re.sub(r"""/\*.*?\*/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.""","",s,flags=re.S):
   depth+=(c=='{')-(c=='}')
   if depth<0:raise ValueError('Graffa CSS inattesa')
  if depth:raise ValueError('Graffa CSS non chiusa')
  return 'parentesi CSS' 
 if p.name=='CNAME':assert s.strip()=='openrilievo.it';return 'dominio'
 return 'testo UTF-8 non vuoto'
failed=0
with open(sys.argv[1],'w',encoding='utf-8-sig') as f:
 w=csv.writer(f,delimiter=';');w.writerow(['Percorso','Byte','SHA256','Esito','Verifica'])
 for p in sorted(P('.').rglob('*')):
  if not p.is_file() or any(x in ('.git','node_modules','__pycache__') for x in p.parts):continue
  b=p.read_bytes()
  try:note=check(p,b);status='OK'
  except Exception as e:note=repr(e);failed+=1;status='VERIFICARE';print(p,note[:300],flush=True)
  w.writerow([str(p),len(b),hashlib.sha256(b).hexdigest(),status,note])
sys.exit(bool(failed))
