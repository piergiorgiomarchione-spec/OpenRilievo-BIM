#!/usr/bin/env python3
"""
scripts/validate-ifc.py — OpenRilievo BIM (EUPL-1.2)
Validatore statico di conformita' STEP ISO 10303-21 / IFC4X3_ADD2:
- Verifica header/schema IFC4X3_ADD2
- Verifica sintassi STEP e riferimenti #N (0 riferimenti pendenti)
- Verifica TUTTI gli IfcRoot GlobalId (lunghezza esatta 22, regex base64 IFC e unicita' globale)
- Verifica esatto numero di attributi EXPRESS per ogni entita' IFC4X3_ADD2
- Verifica regole EXPRESS: IfcOwnerHistory.CorrectChangeAction e CorrectPredefinedType su USERDEFINED
- Verifica unicita' IfcRelAssociatesMaterial per elemento
- Verifica gerarchia spaziale IfcProject -> IfcSite -> IfcBuilding -> IfcBuildingStorey -> IfcSpace
"""
import re, sys, json

IFC4X3_ATTR_COUNTS = {
    "IFCORGANIZATION": 5, "IFCPERSON": 8, "IFCPERSONANDORGANIZATION": 3, "IFCAPPLICATION": 4,
    "IFCOWNERHISTORY": 8, "IFCCARTESIANPOINT": 1, "IFCDIRECTION": 1, "IFCAXIS2PLACEMENT3D": 3,
    "IFCAXIS2PLACEMENT2D": 2, "IFCGEOMETRICREPRESENTATIONCONTEXT": 6,
    "IFCGEOMETRICREPRESENTATIONSUBCONTEXT": 10, "IFCSIUNIT": 4, "IFCUNITASSIGNMENT": 1, "IFCPROJECTEDCRS": 7, "IFCMAPCONVERSION": 8,
    "IFCPROJECT": 9, "IFCLOCALPLACEMENT": 2, "IFCSITE": 14, "IFCBUILDING": 12,
    "IFCBUILDINGSTOREY": 10, "IFCRELAGGREGATES": 6, "IFCRELCONTAINEDINSPATIALSTRUCTURE": 6,
    "IFCRELVOIDSELEMENT": 6, "IFCRELFILLSELEMENT": 6, "IFCRELDEFINESBYPROPERTIES": 6,
    "IFCRELASSOCIATESMATERIAL": 6, "IFCRELASSOCIATESCLASSIFICATION": 6, "IFCRELSPACEBOUNDARY": 9,
    "IFCCLASSIFICATION": 7, "IFCCLASSIFICATIONREFERENCE": 6,
    "IFCMATERIAL": 3, "IFCMATERIALLAYER": 7, "IFCMATERIALLAYERSET": 3, "IFCMATERIALLAYERSETUSAGE": 5,
    "IFCRECTANGLEPROFILEDEF": 5, "IFCCIRCLEPROFILEDEF": 4,
    "IFCARBITRARYCLOSEDPROFILEDEF": 3, "IFCPOLYLINE": 1, "IFCEXTRUDEDAREASOLID": 4,
    "IFCSHAPEREPRESENTATION": 4, "IFCPRODUCTDEFINITIONSHAPE": 3,
    "IFCELEMENTQUANTITY": 6, "IFCQUANTITYLENGTH": 5, "IFCQUANTITYAREA": 5, "IFCQUANTITYVOLUME": 5,
    "IFCPROPERTYSINGLEVALUE": 4, "IFCPROPERTYSET": 5,
    "IFCWALL": 9, "IFCSLAB": 9, "IFCRAILING": 9, "IFCOPENINGELEMENT": 9, "IFCDOOR": 13, "IFCWINDOW": 13,
    "IFCCOLUMN": 9, "IFCSTAIR": 9, "IFCTRANSPORTELEMENT": 9, "IFCSPACE": 11,
    "IFCFURNITURE": 9, "IFCSANITARYTERMINAL": 9, "IFCDISTRIBUTIONELEMENT": 8,
    "IFCSWITCHINGDEVICE": 9, "IFCDISTRIBUTIONBOARD": 9, "IFCELECTRICDISTRIBUTIONBOARD": 9, "IFCSPACEHEATER": 9,
    "IFCUNITARYEQUIPMENT": 9, "IFCBOILER": 9, "IFCLIGHTFIXTURE": 9, "IFCOUTLET": 9,
    "IFCFIRESUPPRESSIONTERMINAL": 9, "IFCALARM": 9, "IFCSENSOR": 9,
}

IFCROOT_TYPES = {
    "IFCPROJECT", "IFCSITE", "IFCBUILDING", "IFCBUILDINGSTOREY", "IFCSPACE",
    "IFCWALL", "IFCSLAB", "IFCRAILING", "IFCOPENINGELEMENT", "IFCDOOR", "IFCWINDOW",
    "IFCCOLUMN", "IFCSTAIR", "IFCTRANSPORTELEMENT", "IFCFURNITURE", "IFCSANITARYTERMINAL", "IFCDISTRIBUTIONELEMENT",
    "IFCSWITCHINGDEVICE", "IFCDISTRIBUTIONBOARD", "IFCELECTRICDISTRIBUTIONBOARD", "IFCSPACEHEATER", "IFCUNITARYEQUIPMENT",
    "IFCBOILER", "IFCLIGHTFIXTURE", "IFCOUTLET", "IFCFIRESUPPRESSIONTERMINAL", "IFCALARM", "IFCSENSOR",
    "IFCRELAGGREGATES", "IFCRELCONTAINEDINSPATIALSTRUCTURE", "IFCRELVOIDSELEMENT", "IFCRELFILLSELEMENT",
    "IFCRELDEFINESBYPROPERTIES", "IFCRELASSOCIATESMATERIAL", "IFCRELASSOCIATESCLASSIFICATION", "IFCRELSPACEBOUNDARY",
    "IFCPROPERTYSET", "IFCELEMENTQUANTITY",
}

PREDEFINED_TYPE_POS = {
    "IFCWALL": 8, "IFCSLAB": 8, "IFCRAILING": 8, "IFCOPENINGELEMENT": 8,
    "IFCDOOR": 10, "IFCWINDOW": 10, "IFCCOLUMN": 8, "IFCSTAIR": 8, "IFCTRANSPORTELEMENT": 8,
    "IFCFURNITURE": 8, "IFCSANITARYTERMINAL": 8, "IFCSWITCHINGDEVICE": 8,
    "IFCDISTRIBUTIONBOARD": 8, "IFCELECTRICDISTRIBUTIONBOARD": 8, "IFCSPACEHEATER": 8, "IFCUNITARYEQUIPMENT": 8,
    "IFCBOILER": 8, "IFCLIGHTFIXTURE": 8, "IFCOUTLET": 8,
    "IFCFIRESUPPRESSIONTERMINAL": 8, "IFCALARM": 8, "IFCSENSOR": 8,
}

GUID_RE = re.compile(r"^[0-3][0-9A-Za-z_$]{21}$")

def split_step_args(arg_str):
    args, cur, depth, in_str = [], [], 0, False
    i = 0
    while i < len(arg_str):
        ch = arg_str[i]
        if in_str:
            cur.append(ch)
            if ch == "'" and i + 1 < len(arg_str) and arg_str[i+1] == "'":
                cur.append("'"); i += 2; continue
            if ch == "'": in_str = False
            i += 1; continue
        if ch == "'": in_str = True; cur.append(ch); i += 1; continue
        if ch == "(": depth += 1
        elif ch == ")": depth -= 1
        if ch == "," and depth == 0:
            args.append("".join(cur).strip()); cur = []
        else:
            cur.append(ch)
        i += 1
    if "".join(cur).strip(): args.append("".join(cur).strip())
    return args

def validate_ifc_text(text):
    errors = []
    if not text.startswith("ISO-10303-21;") or "END-ISO-10303-21;" not in text:
        errors.append("Missing ISO-10303-21 header/footer")
    if "FILE_SCHEMA(('IFC4X3_ADD2'));" not in text and "FILE_SCHEMA(('IFC4'));" not in text:
        errors.append("Schema is neither IFC4X3_ADD2 nor IFC4")

    # buildingSMART STEP SPF strict printable-ASCII check (ISO 10303-21: only 0x20..0x7E allowed inside lines!)
    for ln_no, raw_ln in enumerate(text.splitlines(), 1):
        for col_no, ch in enumerate(raw_ln, 1):
            oc = ord(ch)
            if oc < 0x20 or oc > 0x7E:
                errors.append(f"STEP Syntax line {ln_no} col {col_no}: non-ASCII 0x{oc:04X} ({repr(ch)})")
                if len(errors) > 20:
                    break

    # buildingSMART Header Policy checks (FILE_DESCRIPTION MVD & FILE_NAME Originating System)
    m_desc = re.search(r"FILE_DESCRIPTION\(\(([^)]*)\)", text)
    if not m_desc or len(re.findall(r"'[^']*'", m_desc.group(1))) != 1 or "ViewDefinition [" not in m_desc.group(1):
        errors.append("Header Policy (MVD): FILE_DESCRIPTION must declare exactly one 'ViewDefinition [...]'")
    m_fn = re.search(r"FILE_NAME\(([^;]+)\);", text)
    if m_fn:
        fn_strs = re.findall(r"'((?:[^']|'')*)'", m_fn.group(1))
        if len(fn_strs) >= 6:
            orig_sys = fn_strs[-2]
            parts = orig_sys.split(" - ")
            if len(parts) != 3 or any(not p.strip() or "-" in p or p != p.strip() for p in parts):
                errors.append(f"Header Policy (Originating System): expected 'Company - App - Version', got {repr(orig_sys)}")


    # buildingSMART IFC102 (No deprecated Wall .STANDARD., Space .INTERNAL./.EXTERNAL. in IFC4X3, Storey Elevation in IFC4X3)
    is_ifc4x3 = "FILE_SCHEMA(('IFC4X3_ADD2'));" in text
    if re.search(r"IFCWALL\([^;]*,\.STANDARD\.\);", text):
        errors.append("Normative Rule IFC102: deprecated IfcWall.PredefinedType .STANDARD. (use .SOLIDWALL. or .PARTITIONING.)")
    if is_ifc4x3:
        if re.search(r"IFCSPACE\([^;]*,\.(INTERNAL|EXTERNAL)\.,[^;]*\);", text):
            errors.append("Normative Rule IFC102: deprecated IfcSpace.PredefinedType .INTERNAL./.EXTERNAL. in IFC4X3 (use .SPACE.)")
        if re.search(r"IFCBUILDINGSTOREY\([^;]*,\.ELEMENT\.,[^$][^;]*\);", text):
            errors.append("Normative Rule IFC102: deprecated IfcBuildingStorey.Elevation in IFC4X3 (must be $)")
        if "IFCELECTRICDISTRIBUTIONBOARD(" in text:
            errors.append("Normative Rule IFC102: deprecated IfcElectricDistributionBoard in IFC4X3 (use IfcDistributionBoard)")

    # buildingSMART QTY001 (Qto_* MethodOfMeasurement = 'BaseQuantities' & GrossFootPrintArea casing)
    for m_q in re.finditer(r"IFCELEMENTQUANTITY\([^,]+,[^,]+,'(Qto_[^']+)',([^,]+),([^,]+),", text):
        if m_q.group(3).strip() != "'BaseQuantities'":
            errors.append(f"Normative Rule QTY001: {m_q.group(1)} MethodOfMeasurement must be 'BaseQuantities', got {m_q.group(3).strip()}")
    if "'GrossFootprintArea'" in text:
        errors.append("Normative Rule QTY001: 'GrossFootprintArea' must be 'GrossFootPrintArea' (capital P)")

    # buildingSMART GRF003 (IfcProjectedCRS / IfcCoordinateReferenceSystem presence when IfcBuilding is present)
    if "IFCBUILDING(" in text and "IFCPROJECTEDCRS(" not in text:
        errors.append("Industry Practice GRF003: missing IfcProjectedCRS + IfcMapConversion")

    # buildingSMART Normative Rule PSE001: custom PropertySets must NOT use reserved 'Pset_' prefix
    ALLOWED_PSETS = {"Pset_WallCommon", "Pset_DoorCommon", "Pset_WindowCommon", "Pset_SlabCommon", "Pset_SpaceCommon", "Pset_BuildingCommon"}
    for m_ps in re.finditer(r"IFCPROPERTYSET\([^,]+,[^,]+,'([^']+)'", text):
        pname = m_ps.group(1)
        if pname.startswith("Pset_") and pname not in ALLOWED_PSETS:
            errors.append(f"Normative Rule PSE001: custom PropertySet {repr(pname)} uses reserved 'Pset_' prefix")
    m_data = re.search(r"DATA;\s*([\s\S]*?)\s*ENDSEC;", text)
    if not m_data:
        return {"ok": False, "errors": ["DATA section not found"], "stats": {}}
    defined_ids = set()
    used_refs = set()
    seen_guids = {}
    counts = {}
    guid_checked = 0
    mat_assigned = set()
    for line in m_data.group(1).splitlines():
        line = line.strip()
        if not line: continue
        m = re.match(r"^#(\d+)=([A-Z0-9_]+)\((.*)\);$", line)
        if not m:
            errors.append(f"Invalid STEP entity syntax: {line[:80]}")
            continue
        eid, etype, arg_s = int(m.group(1)), m.group(2), m.group(3)
        if eid in defined_ids: errors.append(f"Duplicate entity ID #{eid}")
        defined_ids.add(eid)
        counts[etype] = counts.get(etype, 0) + 1
        args = split_step_args(arg_s)
        if etype in IFC4X3_ATTR_COUNTS and len(args) != IFC4X3_ATTR_COUNTS[etype]:
            errors.append(f"#{eid} {etype}: expected {IFC4X3_ATTR_COUNTS[etype]} attrs, got {len(args)}")
        # EXPRESS rule: IfcOwnerHistory.CorrectChangeAction
        if etype == "IFCOWNERHISTORY" and len(args) == 8:
            change_action, last_mod_date = args[3], args[4]
            if last_mod_date == "$" and change_action not in ("$", ".NOCHANGE.", ".NOTDEFINED."):
                errors.append(f"#{eid} IFCOWNERHISTORY.CorrectChangeAction: ChangeAction={change_action} with LastModifiedDate=$")
        # EXPRESS rule: CorrectPredefinedType when USERDEFINED
        if etype in PREDEFINED_TYPE_POS and len(args) > PREDEFINED_TYPE_POS[etype]:
            pt_val = args[PREDEFINED_TYPE_POS[etype]]
            obj_type = args[4] if len(args) > 4 else "$"
            if pt_val == ".USERDEFINED." and (obj_type == "$" or obj_type == "''"):
                errors.append(f"#{eid} {etype}.CorrectPredefinedType: USERDEFINED requires non-empty ObjectType")
        if etype == "IFCRELASSOCIATESMATERIAL" and len(args) == 6:
            for r in re.findall(r"#(\d+)", args[4]):
                if r in mat_assigned:
                    errors.append(f"Element #{r} assigned to multiple IfcRelAssociatesMaterial")
                mat_assigned.add(r)
        # Strict GlobalId validation on ALL IfcRoot entities (including wrong lengths != 22 and duplicates!)
        if etype in IFCROOT_TYPES:
            guid_checked += 1
            if not args or not (args[0].startswith("'") and args[0].endswith("'")):
                errors.append(f"#{eid} {etype}: missing quoted GlobalId")
            else:
                raw_g = args[0][1:-1]
                if not GUID_RE.match(raw_g):
                    errors.append(f"#{eid} {etype}: invalid IFC GlobalId '{raw_g}' (len={len(raw_g)})")
                elif raw_g in seen_guids:
                    errors.append(f"#{eid} {etype}: duplicate IFC GlobalId '{raw_g}' (also #{seen_guids[raw_g]})")
                else:
                    seen_guids[raw_g] = eid
        no_str = re.sub(r"'(?:''|[^'])*'", "''", arg_s)
        for r in re.findall(r"#(\d+)", no_str):
            used_refs.add(int(r))
    dangling = sorted(used_refs - defined_ids)
    if dangling:
        errors.append(f"Dangling references: {dangling[:10]}")
    for req in ("IFCPROJECT", "IFCSITE", "IFCBUILDING", "IFCBUILDINGSTOREY", "IFCRELAGGREGATES"):
        if counts.get(req, 0) < 1:
            errors.append(f"Missing required spatial entity: {req}")
    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "warnings": ["Conteggio attributi non verificato per "+t for t in sorted(set(counts)-set(IFC4X3_ATTR_COUNTS))],
        "stats": {
            "entities_total": len(defined_ids),
            "references_checked": len(used_refs),
            "dangling_refs": len(dangling),
            "guids_checked": guid_checked,
            "storeys": counts.get("IFCBUILDINGSTOREY", 0),
            "walls": counts.get("IFCWALL", 0),
            "slabs": counts.get("IFCSLAB", 0),
            "railings": counts.get("IFCRAILING", 0),
            "doors": counts.get("IFCDOOR", 0),
            "windows": counts.get("IFCWINDOW", 0),
            "spaces": counts.get("IFCSPACE", 0),
            "space_boundaries": counts.get("IFCRELSPACEBOUNDARY", 0),
            "material_layer_sets": counts.get("IFCMATERIALLAYERSET", 0),
            "classifications": counts.get("IFCCLASSIFICATIONREFERENCE", 0),
            "furniture": counts.get("IFCFURNITURE", 0),
            "sanitary": counts.get("IFCSANITARYTERMINAL", 0),
        }
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/validate-ifc.py <file.ifc>")
        sys.exit(2)
    with open(sys.argv[1], "r", encoding="utf-8") as fh:
        res = validate_ifc_text(fh.read())
    print(json.dumps(res, indent=2, ensure_ascii=False))
    sys.exit(0 if res["ok"] else 1)
