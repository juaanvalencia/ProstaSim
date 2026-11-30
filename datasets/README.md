# Datasets de referencia

Datos públicos y anonimizados que respaldan los valores clínicos de los casos. En cuatro casos, la aplicación usa la edad, el PSA y el volumen de pacientes reales de PI-CAI, filtrados por la lección de cada caso (`src/components/clinicalCases/data/realPatients.json`, generado con `scripts/generar_pacientes_reales.py`). La explicación completa está en [`Docs/datos-de-los-casos.md`](../Docs/datos-de-los-casos.md).

| Carpeta | Dataset | Contenido | Licencia |
| --- | --- | --- | --- |
| `picai/` | PI-CAI, *Public Training and Development Dataset* (marksheet clínico) | 1500 pacientes con resonancia de próstata: edad, PSA, densidad de PSA, volumen prostático, PI-RADS y resultado de cáncer clínicamente significativo | CC BY-NC 4.0 |
| `nhanes/` (no versionada) | NHANES 2009-2010, CDC: archivos `PSA_F` y `DEMO_F` | PSA total y edad de hombres de 40 años o más de la población general de Estados Unidos | Dominio público |

## Cómo reproducir los resultados

```bash
# PI-CAI: solo necesita Python
python datasets/scripts/generar_pacientes_reales.py   # pacientes que usa la aplicación
python datasets/scripts/perfil_picai.py               # rangos por caso

# NHANES: descargar PSA_F.XPT y DEMO_F.XPT en datasets/nhanes/ y tener pandas instalado
python datasets/scripts/psa_por_edad_nhanes.py
```

Los archivos de NHANES se descargan de:

- https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2009/DataFiles/PSA_F.XPT
- https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2009/DataFiles/DEMO_F.XPT

## Atribución

- **PI-CAI:** Saha A., Bosma J. S., Twilt J. J. y colaboradores. *Artificial intelligence and radiologists in prostate cancer detection on MRI (PI-CAI): an international, paired, non-inferiority, confirmatory study*. Lancet Oncol 2024; 25: 879-887. Etiquetas y marksheet clínico: https://github.com/DIAGNijmegen/picai_labels (licencia [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)). El archivo `picai/marksheet.csv` se incluye sin modificaciones.
- **NHANES:** Centers for Disease Control and Prevention (CDC), National Center for Health Statistics. *National Health and Nutrition Examination Survey Data, 2009-2010*. Hyattsville, MD.
