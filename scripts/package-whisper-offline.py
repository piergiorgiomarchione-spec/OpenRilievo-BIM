"""Build the optional offline ZIP from the exact published manifest, fail closed."""
import hashlib,json,pathlib,subprocess,sys,tarfile,tempfile,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
M=json.loads((ROOT/'docs/MANIFEST_VOICE_SHA256.json').read_text())
def verify(p,n,h):
 if p.stat().st_size!=n or hashlib.sha256(p.read_bytes()).hexdigest()!=h:raise RuntimeError('SHA-256/size mismatch: '+p.name)
def fetch(url,p):
 p.parent.mkdir(parents=True,exist_ok=True)
 subprocess.run(['curl','--fail','--location','--silent','--show-error','--retry','3','--max-time','180',url,'--output',str(p)],check=True)
def main(out):
 out.mkdir(exist_ok=True,parents=True)
 with tempfile.TemporaryDirectory() as d:
  a=pathlib.Path(d);(a/'REV').write_text(M['revision']);model='https://huggingface.co/'+M['model']+'/resolve/'+M['revision']+'/'
  for f in M['files']:
   if f['name'].startswith('model/'):
    p=a/f['name'];fetch(model+f['name'].removeprefix('model/'),p);verify(p,f['bytes'],f['sha256'])
  tar=a/'transformers.tgz';fetch('https://registry.npmjs.org/@huggingface/transformers/-/transformers-3.7.6.tgz',tar)
  names=['transformers.min.js']+[f['name'].removeprefix('runtime/') for f in M['files'] if f['name'].startswith('runtime/')]
  with tarfile.open(tar,'r:gz') as t:
   for name in names:
    p=a/'package/dist'/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(t.extractfile('package/dist/'+name).read())
  for f in M['files']:
   if f['name'].startswith('runtime/'):verify(a/'package/dist'/f['name'].removeprefix('runtime/'),f['bytes'],f['sha256'])
  if hashlib.sha256((a/'package/dist/transformers.min.js').read_bytes()).hexdigest()!=M['engineSHA256']:raise RuntimeError('Transformer engine hash mismatch')
  result=a/'result';subprocess.run([sys.executable,str(ROOT/'scripts/build-whisper-offline.py'),str(a),str(result)],check=True)
  if json.loads((result/'MANIFEST_VOICE_SHA256.json').read_text())!=M:raise RuntimeError('Output manifest mismatch')
  verify(result/'Whisper_Base_Multilingual_INT8.orvoice',M['packBytes'],M['packSHA256'])
  if (result/'voice-offline.html').read_bytes()!=(ROOT/'voice-offline.html').read_bytes():raise RuntimeError('Companion mismatch')
  zpath=out/'OpenRilievo_Whisper_Offline.zip'
  if zpath.exists():raise FileExistsError(zpath)
  with zipfile.ZipFile(zpath,'w',zipfile.ZIP_DEFLATED) as z:
   for f in sorted(result.iterdir()):z.write(f,f.name)
   z.write(ROOT/'docs/WHISPER_OFFLINE.md','WHISPER_OFFLINE.md')
   for f in sorted((ROOT/'docs/whisper-licenses').glob('*')):z.write(f,'licenses/'+f.name)
  with zipfile.ZipFile(zpath) as z:assert z.testzip() is None
  print(zpath,zpath.stat().st_size,hashlib.sha256(zpath.read_bytes()).hexdigest())
if __name__=='__main__':main(pathlib.Path(sys.argv[1]).resolve())
