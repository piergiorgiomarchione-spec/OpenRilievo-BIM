#!/usr/bin/env python3
"""Validate OpenRilievo BIM gbXML 6.01 output with lxml against GreenBuildingXML_Ver6.01.xsd (when supplied) plus strict structural/reference checks."""
import sys, json, pathlib
from lxml import etree

GB_NS = "http://www.gbxml.org/schema"
NS = {"gb": GB_NS}

def validate_gbxml(xml_path, xsd_path=None):
    tree = etree.parse(str(xml_path))
    root = tree.getroot()
    errors = []
    if root.tag != f"{{{GB_NS}}}gbXML":
        errors.append(f"Unexpected root tag: {root.tag}")
    if root.get("version") != "6.01":
        errors.append(f"Expected version='6.01', got {root.get('version')}")
    loc = root.find(".//gb:Campus/gb:Location", NS)
    if loc is None or loc.find("gb:ZipcodeOrPostalCode", NS) is None or not (loc.find("gb:ZipcodeOrPostalCode", NS).text or "").strip():
        errors.append("Location missing required ZipcodeOrPostalCode")
    empty_sbs = [sb for sb in root.findall(".//gb:SpaceBoundary", NS) if sb.find("gb:PlanarGeometry/gb:PolyLoop", NS) is None]
    if empty_sbs:
        errors.append(f"Found {len(empty_sbs)} SpaceBoundary elements missing PlanarGeometry/PolyLoop")
    cons_ids = {c.get("id") for c in root.findall("gb:Construction", NS)}
    wt_ids = {w.get("id") for w in root.findall("gb:WindowType", NS)}
    space_ids = {s.get("id") for s in root.findall(".//gb:Space", NS)}
    surfs = root.findall(".//gb:Campus/gb:Surface", NS)
    for sf in surfs:
        cid = sf.get("constructionIdRef")
        if not cid or cid not in cons_ids:
            errors.append(f"Surface {sf.get('id')} missing/invalid constructionIdRef={cid}")
        for adj in sf.findall("gb:AdjacentSpaceId", NS):
            sid = adj.get("spaceIdRef")
            if sid not in space_ids:
                errors.append(f"Surface {sf.get('id')} references unknown AdjacentSpaceId={sid}")
        for op in sf.findall("gb:Opening", NS):
            ocid, owid = op.get("constructionIdRef"), op.get("windowTypeIdRef")
            if ocid and ocid not in cons_ids:
                errors.append(f"Opening {op.get('id')} invalid constructionIdRef={ocid}")
            if owid and owid not in wt_ids:
                errors.append(f"Opening {op.get('id')} invalid windowTypeIdRef={owid}")
    xsd_checked = False
    if xsd_path and pathlib.Path(xsd_path).exists():
        schema = etree.XMLSchema(etree.parse(str(xsd_path)))
        xsd_checked = True
        if not schema.validate(tree):
            for err in schema.error_log:
                errors.append(f"XSD line {err.line}: {err.message}")
    return {
        "ok": len(errors) == 0,
        "xsd_checked": xsd_checked,
        "stats": {
            "spaces": len(space_ids),
            "surfaces": len(surfs),
            "constructions": len(cons_ids),
            "windowTypes": len(wt_ids),
            "spaceBoundaries": len(root.findall(".//gb:SpaceBoundary", NS))
        },
        "errors": errors
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(2)
    res = validate_gbxml(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    print(json.dumps(res, indent=2, ensure_ascii=False))
    sys.exit(0 if res["ok"] else 1)
