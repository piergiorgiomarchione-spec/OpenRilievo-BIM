# Provenienza, Hash e Condizioni di Riuso — Schema gbXML 6.01

- **URL ufficiale di riferimento:** `https://www.gbxml.org/schema/6-01/GreenBuildingXML_Ver6.01.xsd`
- **Ente titolare:** Green Building XML (gbXML) Schema, Inc.
- **Condizioni di riuso:** lo schema XSD è pubblicato da gbXML.org come standard aperto gratuito per l'interoperabilità energetica (`https://www.gbxml.org/Licensing`). Per evitare redistribuzione non verificata di file di terzi nel pacchetto offline, lo schema **non viene copiato nel repository**: viene scaricato al volo in CI (`.github/workflows/build-app.yml`), ne viene stampato lo `sha256sum` nei log di build e passato come secondo argomento obbligatorio a `python3 scripts/validate-gbxml-xsd.py --require-xsd <file.xml> /tmp/GreenBuildingXML_Ver6.01.xsd`.
- **Gate bloccante CI:** se `xsd_checked` non è `true`, lo script termina con exit code `1` e la CI fallisce.
- **Coerenza campione `examples/Demo_01_Appartamento_gbXML_601.xml`:** rigenerato dai 7 vani interni reali (`73,43 m²`, `198,26 m³`), 21 pareti reali, 13 aperture e 14 solai (35 `<Surface>` reali in `<Campus>`, zero superfici fittizie), coerente con `examples/Demo_01_Appartamento_Completo_IFC4X3.ifc`.
