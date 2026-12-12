# Caso Dimostrativo Riproducibile — OpenRilievo BIM `v1.0.6`

## 1. Tavola di partenza (riferimento fisso)
- **Oggetto:** Appartamento piano terra (`examples/Demo_01_Appartamento_Completo_IFC4X3.ifc` e `examples/Demo_01_Appartamento_gbXML_601.xml`), Comune di riferimento `Milano (MI)` (`20121`, Zona `E`, `2404 GG`), altezza netta `H = 2,70 m`.
- **Stanza base di controllo rapido (4×3):** rettangolo `4,00 × 3,00 m`, `H = 2,70 m`, porta interna `0,80 × 2,10 m` su parete `1.1`, finestra `1,20 × 1,50 m` (`Hp = 1,00 m`) su parete `1.2`.

## 2. Misure attese verificabili (tolleranza `±0,01 m` / `±0,02 m²`)
| Parametro (Stanza 4×3 di collaudo) | Valore atteso |
| :--- | :---: |
| Superficie netta pavimento (`floorNet`) | `12,00 m²` |
| Superficie soffitto (`ceilNet`) | `12,00 m²` |
| Volume netto (`volNet`) | `32,40 m³` |
| Superficie pareti netta detratte aperture (`wallNet`) | `34,32 m²` |
| Battiscopa netto (`skirtingNet`) | `13,20 ml` |
| Pavimento commerciale +10% sfrido (`floorCommercial`) | `13,20 m²` |
| Rapporto Aero-Illuminante finestra `1,20×1,50` su `12,00 m²` | `1,80 / 12,00 = 15,0%` (`≥ 1/8 = 12,5%`, OK) |

## 3. Scheda raccolta tempi separata (nessun dato precompilato)
Compilare **per entrambe le modalità** (Abituale vs OpenRilievo) sullo **stesso perimetro e stessa qualità**; indicare `0` esplicito se una fase vale zero oppure escluderla da entrambi i metodi:

| Fase | Metodo Abituale (h) | OpenRilievo BIM (h) | Esclusa da entrambi? | Fonte (`cronometro`/`stima`/`documenti`) |
| :--- | :---: | :---: | :---: | :---: |
| 1. Rilievo in campo | `___` | `___` | `[ ]` | `___` |
| 2. Viaggio + restituzione in ufficio | `___` | `___` | `[ ]` | `___` |
| 3. Correzioni / controlli / formazione ripartita | `___` | `___` | `[ ]` | `___` |

- Conferma stesso perimetro e stessa qualità dell'output: `[ ] Sì` `[ ] No (escludere o marcare ND)`

## 4. Controllo indipendente con secondo software
1. **DXF (`LibreCAD` o `QCAD Community`):** aprire il `.dxf` esportato, misurare con strumento Distanza i lati `4,00 m` e `3,00 m`, verificare layer UNI/CEI e blocchi `P1`/`F1`.
2. **IFC4X3 (`Bonsai / BlenderBIM` o `BIMvision`):** aprire il `.ifc` esportato, verificare gerarchia `IfcProject → IfcSite → IfcBuilding → IfcBuildingStorey → IfcSpace`, volumi netti (`32,40 m³`) e aperture `IfcDoor`/`IfcWindow`.
3. **gbXML 6.01:** validare con `python3 scripts/validate-gbxml-xsd.py --require-xsd <file.xml> GreenBuildingXML_Ver6.01.xsd` verificando `xsd_checked: true` e `errors: []`.
