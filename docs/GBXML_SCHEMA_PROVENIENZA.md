# Verifica 1.0.19

La procedura verifica i due XSD e le loro impronte prima di convalidare gli esempi. Gli schemi rimangono presso l’editore. Le impronte sono calcolate sui byte dei file scaricati, prima della lettura XML. Per il 6.01 si conservano anche i ritorni a capo CRLF e l’istruzione xml-stylesheet. Il confronto con la copia locale usata in precedenza ha confermato che le regole dello schema sono identiche.

* [6.01](https://www.gbxml.org/schema/6-01/GreenBuildingXML_Ver6.01.xsd) · SHA-256 `65e1eec11740f91c47a14d41722a9ef3d462f1f86066bf242be31e6679d8d4b3`
* [7.03](https://www.gbxml.org/schema/7-03/GreenBuildingXML_Ver7.03.xsd) · SHA-256 `74d29fcd38d31dfa1906518c1cbfcc8a9999f2b88e4808d021a92b3e0a9c03ea`

# Provenienza, Hash e Condizioni di Riuso — Schema gbXML 6.01

- **URL ufficiale di riferimento:** `https://www.gbxml.org/schema/6-01/GreenBuildingXML_Ver6.01.xsd`
- **Ente titolare:** Green Building XML (gbXML) Schema, Inc.
- **Condizioni di riuso:** lo schema XSD è pubblicato da gbXML.org come standard aperto gratuito per l'interoperabilità energetica (`https://www.gbxml.org/Licensing`). Per evitare redistribuzione non verificata di file di terzi nel pacchetto offline, lo schema **non viene copiato nel repository**: viene scaricato al volo in CI (`.github/workflows/build-app.yml`), ne viene stampato lo `sha256sum` nei log di build e passato come secondo argomento obbligatorio a `python3 scripts/validate-gbxml-xsd.py --require-xsd <file.xml> /tmp/GreenBuildingXML_Ver6.01.xsd`.
- **Gate bloccante CI:** se `xsd_checked` non è `true`, lo script termina con exit code `1` e la CI fallisce.
- **Coerenza campione `examples/Demo_01_Appartamento_gbXML_601.xml`:** rigenerato dai 7 vani interni reali (`73,43 m²`, `198,26 m³`), 21 pareti reali, 13 aperture e 14 solai (35 `<Surface>` reali in `<Campus>`, zero superfici fittizie), coerente con `examples/Demo_01_Appartamento_Completo_IFC4X3.ifc`.
