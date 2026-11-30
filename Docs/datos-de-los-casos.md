# Datos de los casos clínicos

Los seis casos de PROSTA-SIM combinan dos cosas:

- **Una historia ficticia**, diseñada para enseñar: motivo de consulta, síntomas, preguntas, pistas y retroalimentación. Ningún registro clínico trae esa parte pedagógica.
- **Valores clínicos reales:** en cuatro casos, la edad, el PSA y el volumen prostático del paciente son los de un **paciente real anonimizado** del dataset público PI-CAI. Cada vez que se abre el caso, la aplicación elige uno de los pacientes reales que encajan con la lección del caso, y lo indica en la pantalla del paciente.

Los criterios de diagnóstico y conducta salen de guías clínicas publicadas (PI-RADS v2.1 y las guías de la Asociación Europea de Urología); cada caso muestra sus fuentes al final. Los datasets, su licencia y los scripts están en la carpeta [`datasets/`](../datasets/README.md).

## Datasets usados

| Dataset | Qué aporta | Pacientes |
| --- | --- | --- |
| **PI-CAI** (marksheet clínico, licencia CC BY-NC 4.0) | Pacientes reales con PSA elevado a los que se les hizo resonancia: edad, PSA, volumen prostático, PI-RADS y si tenían cáncer clínicamente significativo. **La aplicación usa estos pacientes.** | 1500 |
| **NHANES 2009-2010** (CDC, dominio público) | PSA de hombres de la población general según su edad. Se usa para verificar el caso 01. | 1746 hombres de 40 a 80 años |

## Cómo se eligen los pacientes reales

Un paciente real cualquiera no sirve para cualquier caso: si en el caso 06 apareciera alguien con densidad de PSA baja, la respuesta correcta (biopsia) dejaría de serlo. Por eso el script `datasets/scripts/generar_pacientes_reales.py` filtra PI-CAI con las condiciones que protegen la lección de cada caso y guarda el resultado en `src/components/clinicalCases/data/realPatients.json`.

| Caso | Lección | Condiciones del filtro | Pacientes reales |
| --- | --- | --- | --- |
| **02** · Cáncer con nódulo palpable | Ante PI-RADS 5 se pide biopsia dirigida | Cáncer clínicamente significativo, PI-RADS 5, PSA de 6 a 20 ng/mL (mayor al control previo de 4,1), próstata de hasta 40 mL, 60 a 78 años | 51 |
| **03** · Cáncer con tacto normal | Un tacto normal no descarta cáncer | Cáncer clínicamente significativo, PI-RADS 4, PSA de 4 a 15, próstata de hasta 40 mL, densidad de PSA mayor a 0,15, 50 a 75 años | 40 |
| **04** · PSA elevado sin cáncer | Evitar una biopsia innecesaria | Sin cáncer significativo, PI-RADS 1-2, PSA de 4 a 10, próstata de 50 mL o más, densidad menor a 0,15, 50 a 74 años | 199 |
| **06** · PI-RADS 3 | La densidad de PSA define la biopsia | PI-RADS 3, PSA de 4 a 15, próstata de hasta 40 mL, densidad mayor a 0,20, 50 a 75 años | 19 |

La densidad de PSA se calcula como PSA dividido por volumen y se redondea igual que se muestra en pantalla, para que el valor que ve el estudiante cumpla siempre la condición.

En el caso 06 el dataset también respalda la lección: entre los pacientes reales con PI-RADS 3, los que tenían densidad **mayor a 0,20** tuvieron cáncer significativo en el **23 %** (8 de 35), y los que tenían **menos de 0,15**, en el **13 %** (6 de 47).

## Casos con valores escritos

- **Caso 01 · Hiperplasia prostática benigna.** PI-CAI no incluye pacientes con este perfil. Su PSA de 2,8 ng/mL se verificó con NHANES: entre 404 hombres de 62 a 72 años de la población general la mediana es 1,21 y el percentil 95 es 5,62, así que 2,8 está en el percentil 80, por encima de la mediana pero lejos de los valores altos. Respalda la conclusión del caso: «sin elevación relevante para su edad».
- **Caso 05 · Prostatitis bacteriana aguda.** Ningún dataset incluye pacientes con infección aguda de la próstata. Se respalda con las guías de la Asociación Europea de Urología sobre infecciones urológicas.

## Pruebas

- `tests/components/clinicalCases/logic/caseVariants.test.js` verifica que cada caso con pacientes reales muestre la edad, el PSA, el volumen y la densidad de uno de ellos; que **todos** los pacientes de cada grupo cumplan la lección del caso; y que elegir al paciente no cambie el nombre ni el orden de las respuestas de los intentos ya guardados.
- `tests/components/clinicalCases/data/casesData.test.js` verifica que la densidad de PSA coincida con el PSA y el volumen que muestra el caso.

## Cómo reproducirlo

```bash
python datasets/scripts/generar_pacientes_reales.py   # regenera los pacientes de la aplicación
python datasets/scripts/perfil_picai.py               # rangos de pacientes reales por caso
```

## Limitaciones

- PI-CAI incluye pacientes de centros europeos a los que ya se les indicó una resonancia, no a la población general.
- El dataset no trae el tamaño de la lesión, los síntomas ni una segunda medición de PSA: esos datos siguen siendo parte de la historia ficticia del caso.
- NHANES describe a la población de Estados Unidos entre 2009 y 2010.
- El contenido clínico todavía debe revisarlo un profesional de la salud.
