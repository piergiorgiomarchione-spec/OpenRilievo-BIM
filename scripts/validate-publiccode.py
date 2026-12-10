#!/usr/bin/env python3
"""
scripts/validate-publiccode.py — OpenRilievo BIM v1.0.3 (EUPL-1.2)
Validatore riproducibile dello schema publiccode.yml v0.4 (Developers Italia / Art. 69 CAD).
Funziona sia con PyYAML che con parser deterministico integrato (zero dipendenze obbligatorie).
"""
import sys, re, json

VALID_CATS = {
    "accounting","agile-project-management","applicant-tracking","application-development",
    "appointment-scheduling","backup","billing-and-invoicing","blog","budgeting",
    "building-management","business-intelligence","business-process-management","cad",
    "call-center-management","cloud-management","collaboration","communications",
    "compliance-management","content-management","crm","customer-service-and-support",
    "data-analytics","data-collection","data-visualization","digital-asset-management",
    "digital-citizenship","document-management","donor-management","e-commerce","e-signature",
    "educational-content","email-management","email-marketing","employee-management",
    "enterprise-project-management","enterprise-social-networking","erp","event-management",
    "facility-management","financial-reporting","fleet-management","fundraising","gamification",
    "geographic-information-systems","grant-management","graphic-design","help-desk","hr",
    "ide","identity-management","instant-messaging","inventory-management",
    "it-asset-management","it-development","it-management","it-security",
    "it-service-management","knowledge-management","learning-management-system","marketing",
    "mind-mapping","mobile-marketing","mobile-payment","network-management","office",
    "online-booking","online-community","payment-gateway","payroll","predictive-analysis",
    "procurement","productivity-suite","project-collaboration","project-management",
    "property-management","real-estate-management","regulations-and-directives",
    "remote-support","resource-management","sales-management","seo","service-desk",
    "social-media","survey","talent-management","task-management","taxes-management",
    "test-management","time-management","time-tracking","translation","video-conferencing",
    "video-editing","visitor-management","voip","warehouse-management","web-collaboration",
    "web-conferencing","website-builder","whistleblowing","workflow-management"
}
VALID_SCOPES = {
    "agriculture","culture","defence","education","emergency-services","employment","energy",
    "environment","finance-and-economic-development","foreign-affairs","government",
    "healthcare","infrastructures","justice","local-authorities","manufacturing","research",
    "science-and-technology","security","society","sport","tourism","transportation","welfare"
}

def extract_list(txt, key):
    m = re.search(rf"^\s*{re.escape(key)}:\s*\n((?:\s+-\s+[^\n]+\n?)+)", txt, re.M)
    return [x.strip() for x in re.findall(r"^\s+-\s+([^\n]+)", m.group(1), re.M)] if m else []

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "publiccode.yml"
    txt = open(path, encoding="utf-8").read()
    errors, checks = [], []

    ver_m = re.search(r"^publiccodeYmlVersion:\s*['\"]?([^'\"\n]+)['\"]?", txt, re.M)
    if ver_m and ver_m.group(1).strip() in ("0.4", "0.5"):
        checks.append(f"OK publiccodeYmlVersion: {ver_m.group(1).strip()}")
    else:
        errors.append("publiccodeYmlVersion non valido o assente")

    cats = extract_list(txt, "categories")
    bad_cats = [c for c in cats if c not in VALID_CATS]
    if cats and not bad_cats:
        checks.append(f"OK categories ({len(cats)}): {cats}")
    else:
        errors.append(f"categories non valide: {bad_cats or 'vuote'}")

    scopes = extract_list(txt, "scope")
    bad_scopes = [s for s in scopes if s not in VALID_SCOPES]
    if scopes and not bad_scopes:
        checks.append(f"OK intendedAudience.scope ({len(scopes)}): {scopes}")
    else:
        errors.append(f"scope non validi: {bad_scopes or 'vuoti'}")

    url_m = re.search(r"^url:\s*(\S+)", txt, re.M)
    land_m = re.search(r"^landingURL:\s*(\S+)", txt, re.M)
    if url_m and url_m.group(1).startswith("https://") and land_m and land_m.group(1).startswith("https://"):
        checks.append(f"OK url={url_m.group(1)} landingURL={land_m.group(1)}")
    else:
        errors.append("url o landingURL HTTPS mancante")

    sw_m = re.search(r"^softwareVersion:\s*['\"]?([^'\"\n]+)['\"]?", txt, re.M)
    if sw_m:
        checks.append(f"OK softwareVersion: {sw_m.group(1).strip()}")
    else:
        errors.append("softwareVersion assente")

    lic_m = re.search(r"^\s*license:\s*(\S+)", txt, re.M)
    if lic_m and lic_m.group(1) == "EUPL-1.2":
        checks.append("OK legal.license: EUPL-1.2")
    else:
        errors.append("legal.license non EUPL-1.2")

    em_m = re.search(r"^\s*email:\s*(\S+)", txt, re.M)
    if em_m and "@" in em_m.group(1) and "noreply" not in em_m.group(1).lower():
        checks.append(f"OK reachable contact email: {em_m.group(1)}")
    else:
        errors.append("Contatto email mancante o noreply")

    if re.search(r"^\s*codiceIPA:\s*''\s*$", txt, re.M):
        checks.append("OK it.riuso.codiceIPA: '' (titolarità privata)")
    else:
        errors.append("codiceIPA deve essere vuoto per titolarità privata")

    langs = extract_list(txt, "availableLanguages")
    if "it" in langs:
        checks.append(f"OK availableLanguages: {langs}")
    else:
        errors.append("availableLanguages privo di 'it'")

    if "dettatura vocale" in txt and ("r372554954" in txt or "r331838529" in txt) and ("r918678735" in txt or "r877962310" in txt):
        checks.append("OK trasparenza dettatura vocale e validazioni IFC riferite a singoli file campione")
    else:
        errors.append("Mancano note su dettatura esterna o riferimenti file campione IFC")

    result = {"ok": len(errors) == 0, "validator": "scripts/validate-publiccode.py v1.0.3", "file": path, "checks": checks, "errors": errors}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    sys.exit(0 if result["ok"] else 1)

if __name__ == "__main__":
    main()
