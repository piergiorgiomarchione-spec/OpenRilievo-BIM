"""Rebuild or verify the SHA-256 manifest. Exclude only the manifest and transient tools."""
import datetime,hashlib,json,re,subprocess,sys
from pathlib import Path
out=Path('MANIFEST_SHA256.json')
m=json.loads(out.read_text(encoding='utf8'))
if '--tracked' in sys.argv or Path('.git').exists():
 paths=[Path(p) for p in subprocess.check_output(['git','ls-files','-z']).decode().split(chr(0)) if p]
else:paths=[p for p in Path('.').rglob('*') if p.is_file() and not set(p.parts)&{'.git','node_modules','__pycache__'}]
files=[]
for p in sorted(paths,key=lambda p:p.as_posix()):
 if p==out:continue
 b=p.read_bytes()
 files.append(dict(file=p.as_posix(),bytes=len(b),sha256=hashlib.sha256(b).hexdigest()))
fields={'edition':json.loads(Path('src/manifest.json').read_text(encoding='utf-8'))['version'],'status':'release','package':'OpenRilievo_BIM_'+json.loads(Path('src/manifest.json').read_text(encoding='utf-8'))['version'],'files':files,'fileCount':len(files)}
for key,p in [('App','app.html'),('Landing','index.html'),('Sperimenta','sperimenta-ente.html'),('Guida','guida-strumenti.html')]:
 match=re.search(r"script-src[ ]+[^;]*?'(sha256-[a-zA-Z0-9+/=]{43,44})'",Path(p).read_text(encoding='utf-8'))
 if not match: raise SystemExit('Hash CSP script-src mancante in '+p)
 fields['csp'+key+'ScriptHash']=match.group(1)
if '--check' in sys.argv:
 for k,v in fields.items():
  if m.get(k)!=v:
   if k=='files':
    a={row['file']:row['sha256'] for row in m[k]}
    b={row['file']:row['sha256'] for row in v}
    print('Changed:',sorted(x for x in set(a)|set(b) if a.get(x)!=b.get(x)))
   raise SystemExit('Manifest mismatch: '+k)
else:
 m.pop('packageSource',None)
 m.update(fields,generatedAt=datetime.datetime.now(datetime.timezone.utc).isoformat())
 out.write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
print(len(files),'hashes OK')
