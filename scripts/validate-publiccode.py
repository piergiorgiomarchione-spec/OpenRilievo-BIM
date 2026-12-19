#!/usr/bin/env python3
"""
scripts/validate-publiccode.py — OpenRilievo BIM (EUPL-1.2)
Validatore riproducibile dello schema publiccode.yml major 0 (Developers Italia / Art. 69 CAD).
"""
import sys, re, json
from pathlib import Path

VALID_CATS = {
    "accounting","agile-project-management","applicant-tracking","application-development",
    "appointment-scheduling","backup","billing-and-invoicing","blog","budgeting",
    "business-intelligence","business-process-management","cad",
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
    "real-estate-management","regulations-and-directives",
    "remote-support","resource-management","sales-management","seo","service-desk",
    "social-media","survey","talent-management","task-management","taxes-management",
    "test-management","time-management","time-tracking","translation","video-conferencing",
    "video-editing","visitor-management","voip","warehouse-management","web-collaboration",
    "web-conferencing","website-builder","whistleblowing","workflow-management"
}
VALID_SCOPES = {
    "agriculture","culture","defence","education","emergency-services","employment","energy",
    "environment","finance-and-economic-development","foreign-affairs",
    "healthcare","infrastructures","justice","local-authorities","manufacturing","research",
    "science-and-technology","security","society","sport","tourism","transportation","welfare"
}

def extract_list_strict(txt, key, errors):
    lines = txt.splitlines()
    items = []
    for i, line in enumerate(lines):
        m = re.match(rf"^(\s*){re.escape(key)}:\s*(.*)$", line)
        if not m:
            continue
        base_ind = len(m.group(1))
        rest = m.group(2).split("#", 1)[0].strip()
        if rest:
            errors.append(f"{key} deve essere una lista YAML di stringhe, non '{rest}'")
            return []
        j = i + 1
        while j < len(lines):
            ln = lines[j]
            if not ln.strip() or ln.lstrip().startswith("#"):
                j += 1; continue
            ind = len(ln) - len(ln.lstrip(" "))
            if ind <= base_ind:
                break
            mi = re.match(r"^\s*-\s+(.*)$", ln)
            if not mi:
                errors.append(f"{key}: elemento YAML strutturato non ammesso alla riga {j+1}: {ln.strip()}")
                j += 1; continue
            val = mi.group(1).split(" #", 1)[0].strip()
            is_quoted = (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'"))
            if (not is_quoted and (": " in val or val.endswith(":"))) or val.startswith(("{", "[")):
                errors.append(f"{key}: atteso elemento stringa alla riga {j+1}, trovato YAML strutturato '{val}'")
            else:
                items.append(val.strip("'\""))
            j += 1
        break
    return items

def check_scalar_string(txt, key, errors):
    lines = txt.splitlines()
    for i, line in enumerate(lines):
        m = re.match(rf"^(\s*){re.escape(key)}:\s*(.*)$", line)
        if not m:
            continue
        base_ind = len(m.group(1))
        rest = m.group(2).split(" #", 1)[0].strip()
        if rest in (">", "|", ">-", "|-"):
            return True
        if rest.startswith(("{", "[")):
            errors.append(f"{key}: atteso scalare stringa, trovato oggetto/lista inline '{rest}'")
            return False
        if not rest:
            j = i + 1
            while j < len(lines) and (not lines[j].strip() or lines[j].lstrip().startswith("#")):
                j += 1
            if j < len(lines) and (len(lines[j]) - len(lines[j].lstrip(" "))) > base_ind:
                errors.append(f"{key}: atteso scalare stringa, trovato blocco YAML strutturato alla riga {j+1}")
                return False
        return True
    return False

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "publiccode.yml"
    with open(path, encoding="utf-8") as fh: txt = fh.read()
    errors, checks = [], []

    try:
        import yaml
        data = yaml.safe_load(txt)
        if not isinstance(data, dict):
            errors.append("Root publiccode.yml deve essere un mapping YAML")
        else:
            for sk in ("name", "url", "landingURL", "softwareVersion", "releaseDate", "developmentStatus", "softwareType"):
                if sk in data and not isinstance(data[sk], str):
                    errors.append(f"Campo '{sk}' deve essere stringa, trovato {type(data[sk]).__name__}")
            for lk in ("platforms", "categories"):
                lst = data.get(lk)
                if not isinstance(lst, list) or not all(isinstance(x, str) for x in lst):
                    errors.append(f"Campo '{lk}' deve essere una lista di sole stringhe")
            desc = data.get("description") or {}
            for lang, dblk in (desc.items() if isinstance(desc, dict) else []):
                if isinstance(dblk, dict):
                    for fk in ("localisedName", "shortDescription", "longDescription", "documentation"):
                        if fk in dblk and not isinstance(dblk[fk], str):
                            errors.append(f"description.{lang}.{fk} deve essere stringa")
                    feats = dblk.get("features")
                    if feats is not None and (not isinstance(feats, list) or not all(isinstance(x, str) for x in feats)):
                        errors.append(f"description.{lang}.features deve essere lista di sole stringhe (no oggetti YAML)")
    except ImportError:
        pass

    for sk in ("name", "url", "landingURL", "softwareVersion", "releaseDate", "developmentStatus", "softwareType", "shortDescription", "localisedName"):
        check_scalar_string(txt, sk, errors)

    ver_m = re.search(r"^publiccodeYmlVersion:\s*['\"]?([^'\"\n#]+)['\"]?", txt, re.M)
    if ver_m and ver_m.group(1).strip() in ("0", "0.4", "0.5"):
        checks.append(f"OK publiccodeYmlVersion: {ver_m.group(1).strip()}")
    else:
        errors.append("publiccodeYmlVersion non valido o assente")

    cats = extract_list_strict(txt, "categories", errors)
    bad_cats = [c for c in cats if c not in VALID_CATS]
    if cats and not bad_cats:
        checks.append(f"OK categories ({len(cats)}): {cats}")
    else:
        errors.append(f"categories non valide: {bad_cats or 'vuote'}")

    countries = extract_list_strict(txt, "countries", errors)
    bad_countries = [c for c in countries if not re.match(r"^[A-Z]{2}$", c)]
    if countries and not bad_countries:
        checks.append(f"OK intendedAudience.countries (ISO-3166 uppercase): {countries}")
    else:
        errors.append(f"countries non validi (atteso ISO 3166-1 alpha-2 maiuscolo es. IT): {bad_countries or 'vuoti'}")

    scopes = extract_list_strict(txt, "scope", errors)
    bad_scopes = [s for s in scopes if s not in VALID_SCOPES]
    if scopes and not bad_scopes:
        checks.append(f"OK intendedAudience.scope ({len(scopes)}): {scopes}")
    else:
        errors.append(f"scope non validi o deprecati: {bad_scopes or 'vuoti'}")

    extract_list_strict(txt, "features", errors)

    url_m = re.search(r"^url:\s*(\S+)", txt, re.M)
    land_m = re.search(r"^landingURL:\s*(\S+)", txt, re.M)
    if url_m and url_m.group(1).startswith("https://") and land_m and land_m.group(1).startswith("https://"):
        checks.append(f"OK url={url_m.group(1)} landingURL={land_m.group(1)}")
    else:
        errors.append("url o landingURL HTTPS mancante")

    sw_m = re.search(r"^softwareVersion:\s*['\"]?([^'\"\n#]+)['\"]?", txt, re.M)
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
        checks.append(f"OK formato contatto")
    else:
        errors.append("Contatto email mancante o noreply")

    if ver_m and ver_m.group(1).strip()=="0":
        if re.search(r"^(?:it|organisation):|^\s+(?:codiceIPA|genericName|authorsFile|repoOwner):",txt,re.M):
            errors.append("Ricontrollare chiavi dismesse o variazione della titolarità privata")
        else:
            checks.append("Schema 0, autore indipendente e nessuna titolarità IPA attribuita")
    elif not re.search(r"^\s*codiceIPA:\s*''\s*(?:#.*)?$",txt,re.M):
        errors.append("Nello schema storico il codice IPA deve essere vuoto")

    langs = extract_list_strict(txt, "availableLanguages", errors)
    if "it" in langs:
        checks.append(f"OK availableLanguages: {langs}")
    else:
        errors.append("availableLanguages privo di 'it'")

    if "dettatura vocale" in txt and "browser/dispositivo" in txt:
        checks.append("OK informativa sulla dettatura vocale")
    else:
        errors.append("Manca l'informativa sulla dettatura vocale tramite browser/dispositivo")

    # The published sample version can differ from the current app version.
    root = Path(__file__).resolve().parents[1]
    readme = (root / "README.md").read_text(encoding="utf-8")
    reports = re.findall(r"\[PDF (r\d+)\]\(\.?/?(docs/ifc/(v[\w.-]+)/[^)]+\.pdf)\)", readme)
    ids = {rid for rid, _, _ in reports}
    if len(ids) < 3 or len(ids) != len(reports):
        errors.append("Tabella dei report buildingSMART nel README incompleta o duplicata")
    for rid, rel, version in reports:
        if not (root / rel).is_file():
            errors.append(f"Report {rid} mancante: {rel}")
    for lang in ("it", "en"):
        section = re.search(rf"^  {lang}: *\n((?:^    .*\n?)+)", txt, re.M)
        claims = [line for line in section[1].splitlines() if "buildingSMART" in line] if section else []
        found = set(re.findall(r"\br\d+\b", " ".join(claims)))
        if found != ids or not ids:
            errors.append(f"Report IFC {lang} discordanti dal README: {sorted(found ^ ids)}")
        elif any(not any(rid in line and version in line for line in claims)
                 for rid, _, version in reports):
            errors.append(f"Versione dei campioni IFC {lang} diversa dal README")
        else:
            checks.append(f"OK riferimenti buildingSMART {lang}: {len(ids)} report")

    result = {"ok": len(errors) == 0, "validator": "scripts/validate-publiccode.py (strict)", "file": path, "checks": checks, "errors": errors}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    sys.exit(0 if result["ok"] else 1)

if __name__ == "__main__":
    main()
