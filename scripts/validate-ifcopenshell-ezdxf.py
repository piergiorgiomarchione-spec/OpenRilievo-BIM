#!/usr/bin/env python3
"""Strict IfcOpenShell EXPRESS & ezdxf verification runner for CI and workstation."""
import sys, json

def main():
    strict = "--strict" in sys.argv
    args = [a for a in sys.argv[1:] if a != "--strict"]
    report = {"strict": strict, "ok": True, "ifcopenshell": None, "ezdxf": None, "failures": []}
    ifc_files = [a for a in args if a.endswith(".ifc")]
    dxf_files = [a for a in args if a.endswith(".dxf")]

    if ifc_files:
        try:
            import ifcopenshell, ifcopenshell.validate
            res_ifc = {}
            for f in ifc_files:
                logger = ifcopenshell.validate.json_logger()
                model = ifcopenshell.open(f)
                ifcopenshell.validate.validate(model, logger, express_rules=True)
                errs = [s for s in logger.statements if str(s.get("level", "")).lower() in ("error", "critical", "")]
                res_ifc[f] = {"schema": model.schema, "entities": len(list(model)), "errors": errs}
                if errs:
                    report["ok"] = False
                    report["failures"].append(f"IfcOpenShell errors in {f}: {len(errs)}")
            report["ifcopenshell"] = res_ifc
        except ImportError as exc:
            report["ifcopenshell"] = f"NOT_INSTALLED ({exc})"
            if strict:
                report["ok"] = False
                report["failures"].append("IfcOpenShell not installed in --strict mode")

    if dxf_files:
        try:
            import ezdxf
            res_dxf = {}
            for f in dxf_files:
                doc = ezdxf.readfile(f)
                auditor = doc.audit()
                res_dxf[f] = {"version": doc.dxfversion, "msp_entities": len(doc.modelspace()), "errors": len(auditor.errors), "fixes": len(auditor.fixes)}
                if len(auditor.errors) > 0:
                    report["ok"] = False
                    report["failures"].append(f"ezdxf errors in {f}: {len(auditor.errors)}")
            report["ezdxf"] = res_dxf
        except ImportError as exc:
            report["ezdxf"] = f"NOT_INSTALLED ({exc})"
            if strict:
                report["ok"] = False
                report["failures"].append("ezdxf not installed in --strict mode")

    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if report["ok"] else 1)

if __name__ == "__main__":
    main()
