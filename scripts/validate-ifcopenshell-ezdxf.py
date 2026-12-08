#!/usr/bin/env python3
"""Optional IfcOpenShell EXPRESS/geometry & ezdxf verification runner for CI and workstation."""
import sys, json

def main():
    report = {"ifcopenshell": None, "ezdxf": None}
    args = sys.argv[1:]
    try:
        import ifcopenshell, ifcopenshell.validate
        res_ifc = {}
        for f in [a for a in args if a.endswith(".ifc")]:
            logger = ifcopenshell.validate.json_logger()
            model = ifcopenshell.open(f)
            ifcopenshell.validate.validate(model, logger, express_rules=True)
            res_ifc[f] = {"schema": model.schema, "entities": len(list(model)), "errors": logger.statements}
        report["ifcopenshell"] = res_ifc
    except ImportError:
        report["ifcopenshell"] = "NOT_INSTALLED"
    try:
        import ezdxf
        res_dxf = {}
        for f in [a for a in args if a.endswith(".dxf")]:
            doc = ezdxf.readfile(f)
            auditor = doc.audit()
            res_dxf[f] = {"version": doc.dxfversion, "msp_entities": len(doc.modelspace()), "errors": len(auditor.errors), "fixes": len(auditor.fixes)}
        report["ezdxf"] = res_dxf
    except ImportError:
        report["ezdxf"] = "NOT_INSTALLED"
    print(json.dumps(report, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    main()
