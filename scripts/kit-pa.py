"""Genera da radice il kit autonomo. --check confronta i contenuti senza scriverli."""
from pathlib import Path
import json,sys,zipfile
v=json.loads(Path('src/manifest.json').read_text())['version']
files=['OpenRilievo_BIM_'+v+'.html','LICENSE','docs/Prova_30_minuti.pdf','docs/Protocollo_PA.pdf','docs/SCHEDA_RESTITUZIONE_PA.csv','docs/PROTOCOLLO_SPERIMENTAZIONE_PA.md','docs/PROTOCOLLO_TEST_5_UTENTI.md']
files += sorted(p.as_posix() for p in Path('docs/ifc').glob('v1.0.1[37]/*.pdf'))
zipname='docs/Kit_PA.zip'
if '--check' not in sys.argv:
 with zipfile.ZipFile(zipname,'w') as z:
  for f in files:
   z.writestr(zipfile.ZipInfo(f,(2026,12,19,0,0,0)),Path(f).read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(zipname) as z:
 assert z.namelist()==files and all(z.read(f)==Path(f).read_bytes() for f in files)
print(len(files),'file del kit PA verificati')

