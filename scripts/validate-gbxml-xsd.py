#!/usr/bin/env python3
"""Validate OpenRilievo BIM gbXML 6.01 or 7.03 with the corresponding XSD plus strict structural/reference checks."""
import sys, json, pathlib
from lxml import etree

GB_NS = "http://www.gbxml.org/schema"
NS = {"gb": GB_NS}

def validate_gbxml(xml_path, xsd_path=None, require_xsd=False, version="6.01"):
    tree = etree.parse(str(xml_path))
    root = tree.getroot()
    errors = []
    if root.tag != f"{{{GB_NS}}}gbXML":
        errors.append(f"Unexpected root tag: {root.tag}")
    if root.get("version") != version:
        errors.append(f"Expected version='{version}', got {root.get('version')}")
    loc = root.find(".//gb:Campus/gb:Location", NS)
    if loc is None or loc.find("gb:ZipcodeOrPostalCode", NS) is None or not (loc.find("gb:ZipcodeOrPostalCode", NS).text or "").strip():
        errors.append("Location missing required ZipcodeOrPostalCode")
    cons_ids = {c.get("id") for c in root.findall("gb:Construction", NS)}
    wt_ids = {w.get("id") for w in root.findall("gb:WindowType", NS)}
    spaces = root.findall(".//gb:Building/gb:Space", NS)
    space_ids = {s.get("id") for s in spaces}
    surfs = root.findall(".//gb:Campus/gb:Surface", NS)
    surf_ids = {sf.get("id") for sf in surfs}
    if not surfs:
        errors.append("Campus missing required Surface elements (surfaces=0)")
    sbs = root.findall(".//gb:SpaceBoundary", NS)
    empty_sbs = [sb for sb in sbs if sb.find("gb:PlanarGeometry/gb:PolyLoop", NS) is None]
    if empty_sbs:
        errors.append(f"Found {len(empty_sbs)} SpaceBoundary elements missing PlanarGeometry/PolyLoop")
    for sb in sbs:
        sref = sb.get("surfaceIdRef")
        if not sref or sref not in surf_ids:
            errors.append(f"SpaceBoundary references missing Campus Surface id={sref}")
    bldg_area_el = root.find(".//gb:Campus/gb:Building/gb:Area", NS)
    if bldg_area_el is not None and spaces:
        b_area = float((bldg_area_el.text or "0").strip())
        sp_sum = sum(float((sp.findtext("gb:Area", "0", NS) or "0").strip()) for sp in spaces)
        if abs(b_area - sp_sum) > 0.15:
            errors.append(f"Building Area ({b_area:.2f}) does not match sum of Space Areas ({sp_sum:.2f})")
    for sf in surfs:
        cid = sf.get("constructionIdRef")
        if not cid or cid not in cons_ids:
            errors.append(f"Surface {sf.get('id')} missing/invalid constructionIdRef={cid}")
        adjs = sf.findall("gb:AdjacentSpaceId", NS)
        if len(adjs) > 2:
            errors.append(f"Surface {sf.get('id')} has >2 AdjacentSpaceId ({len(adjs)})")
        for adj in adjs:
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
    if xsd_path:
        xp = pathlib.Path(xsd_path)
        if not xp.exists():
            errors.append(f"XSD schema file not found: {xsd_path}")
        else:
            schema = etree.XMLSchema(etree.parse(str(xp)))
            xsd_checked = True
            if not schema.validate(tree):
                for err in schema.error_log:
                    errors.append(f"XSD line {err.line}: {err.message}")
    if require_xsd and not xsd_checked:
        errors.append("XSD schema validation was required (--require-xsd) but xsd_checked is false")
    return {
        "ok": len(errors) == 0,
        "xsd_checked": xsd_checked,
        "stats": {
            "spaces": len(space_ids),
            "surfaces": len(surfs),
            "constructions": len(cons_ids),
            "windowTypes": len(wt_ids),
            "spaceBoundaries": len(sbs)
        },
        "errors": errors
    }

if __name__ == "__main__":
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument("--version",choices=["6.01","7.03"],default="6.01")
    parser.add_argument("--require-xsd",action="store_true")
    parser.add_argument("xml")
    parser.add_argument("xsd",nargs="?")
    args=parser.parse_args()
    res=validate_gbxml(args.xml,args.xsd,args.require_xsd,args.version)
    print(json.dumps(res, indent=2, ensure_ascii=False))
    sys.exit(0 if res["ok"] else 1)
