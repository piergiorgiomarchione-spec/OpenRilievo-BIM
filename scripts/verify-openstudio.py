"""Run from the root with OpenStudio 3.11.0 Python bindings installed."""
from pathlib import Path
import xml.etree.ElementTree as ET
import openstudio as os
ns="{http://www.gbxml.org/schema}"
for name,expected in [("Appartamento",(1,7,39,13)),("Villetta",(2,18,107,32)),("Palazzina",(4,60,328,94))]:
    path=Path("examples",name+"_v1.0.17_gbXML_703.xml")
    xml=ET.parse(path)
    items=lambda k:xml.findall(".//"+ns+k)
    assert xml.getroot().get('version')=='7.03'
    assert tuple(len(items(k)) for k in ("BuildingStorey","Space","Surface","Opening"))==expected
    expected_faces=sum(len(s.findall(ns+"AdjacentSpaceId")) for s in items('Surface'))
    expected_openings=sum(len(s.findall(ns+"AdjacentSpaceId"))*len(s.findall(ns+"Opening")) for s in items("Surface"))
    translator=os.gbxml.GbXMLReverseTranslator()
    result=translator.loadModel(os.path(str(path.resolve())))
    for e in list(translator.errors())+list(translator.warnings()):
        print(e.logMessage())
    assert result.is_initialized() and not translator.errors() and not translator.warnings()
    m=result.get()
    observed=len(m.getBuildingStorys()),len(m.getSpaces()),len(m.getSurfaces()),len(m.getSubSurfaces())
    assert observed==(*expected[:2],expected_faces,expected_openings),observed
    print(name, "OK · piani, spazi, facce e aperture importate",observed)
    del m,result,translator
