# Datos de los casos clínicos

Los seis casos de PROSTA-SIM son **casos ficticios**: no corresponden a pacientes reales, por privacidad y porque cada uno está diseñado para enseñar algo (un objetivo de aprendizaje, pistas y retroalimentación que ningún registro clínico trae). En conjunto forman un **dataset sintético**: registros estructurados con los mismos campos (edad, síntomas, PSA, pruebas, respuestas) definidos en `src/components/clinicalCases/data/casesData.js`.

Sus valores clínicos se respaldan de dos formas:

1. **Guías clínicas publicadas:** criterios de diagnóstico y conducta (PI-RADS v2.1, guías de la Asociación Europea de Urología). Cada caso muestra sus fuentes al final.
2. **Datasets públicos de pacientes reales:** la edad, el PSA, el volumen y la densidad de PSA de cada caso se comparan con pacientes reales de perfil parecido, para que los números sean realistas.

Los datasets, su licencia y los scripts para reproducir los resultados están en la carpeta [`datasets/`](../datasets/README.md).

## Datasets usados

| Dataset | Qué aporta | Pacientes |
| --- | --- | --- |
| **PI-CAI** (marksheet clínico, licencia CC BY-NC 4.0) | Pacientes reales con PSA elevado a los que se les hizo resonancia: edad, PSA, densidad de PSA, volumen prostático, PI-RADS y si tenían cáncer clínicamente significativo | 1500 |
| **NHANES 2009-2010** (CDC, dominio público) | PSA de hombres de la población general según su edad | 1746 hombres de 40 a 80 años |

## Comparación por caso

El **rango típico** es el intervalo entre el percentil 25 y el 75: la mitad central de los pacientes reales.

### Caso 01 · Hiperplasia prostática benigna (NHANES)

| Dato | Caso | Población general de 62 a 72 años (404 hombres) |
| --- | --- | --- |
| PSA | 2,8 ng/mL | Mediana 1,21 · percentil 75: 2,27 · percentil 95: 5,62 |

Un PSA de 2,8 está en el percentil 80 de los hombres de su edad: por encima de la mediana, algo esperable en una próstata agrandada (55 mL), pero lejos de los valores altos. Respalda la conclusión del caso: «sin elevación relevante para su edad».

### Caso 02 · Cáncer de próstata, PI-RADS 5 (PI-CAI)

Perfil: cáncer clínicamente significativo con lesión PI-RADS 5 (252 pacientes).

| Dato | Caso | Pacientes reales: mediana (rango típico) |
| --- | --- | --- |
| Edad | 65-72 años | 69 (64-73) |
| PSA | 9,8 ng/mL | 12,0 (7,65-21,0) |

### Caso 03 · Cáncer de próstata con tacto normal, PI-RADS 4 (PI-CAI)

Perfil: cáncer clínicamente significativo con lesión PI-RADS 4 (146 pacientes).

| Dato | Caso | Pacientes reales: mediana (rango típico) |
| --- | --- | --- |
| Edad | 60-68 años | 68 (64-72) |
| PSA | 7,2 y 7,5 ng/mL | 8,49 (6,0-12,0) |
| Volumen | 30 mL | 49 (33-65,5) |
| Densidad de PSA | 0,24 ng/mL/cc | 0,17 (0,12-0,26) |

Ajustes hechos a partir de esta comparación: la edad pasó de 56-64 a 60-68 años, y se informa el volumen (30 mL, tamaño normal) del que sale la densidad. Antes, la densidad de 0,18 implicaba una próstata de unos 41 mL, que no coincidía con el «tamaño normal» del tacto rectal.

### Caso 04 · PSA elevado sin cáncer, PI-RADS 2 (PI-CAI)

Perfil: sin cáncer clínicamente significativo y PI-RADS 1-2 (608 pacientes).

| Dato | Caso | Pacientes reales: mediana (rango típico) |
| --- | --- | --- |
| Edad | 58-66 años | 64 (60-69) |
| PSA | 5,6 y 5,3 ng/mL | 7,4 (5,0-11,0) |
| Volumen | 60 mL | 66 (47-95) |
| Densidad de PSA | 0,09 ng/mL/cc | 0,10 (0,08-0,15) |

Ajustes hechos: la edad pasó de 52-60 a 58-66 años y el PSA de 4,6/4,3 a 5,6/5,3 ng/mL, para quedar dentro del rango real. La densidad sigue siendo baja, así que el caso enseña lo mismo.

### Caso 06 · Resultado indeterminado, PI-RADS 3 (PI-CAI)

Perfil: lesión PI-RADS 3 (151 pacientes).

| Dato | Caso | Pacientes reales: mediana (rango típico) |
| --- | --- | --- |
| Edad | 60-68 años | 65 (59-70) |
| PSA | 6,1 y 5,9 ng/mL | 9,45 (6,0-13,0) |
| Volumen | 29 mL | 57 (40-81) |
| Densidad de PSA | 0,21 ng/mL/cc | 0,17 (0,10-0,26) |

El volumen de 29 mL es chico frente a pacientes reales con PI-RADS 3, por eso el tacto la describe como «próstata pequeña». El dataset también respalda la idea central del caso: entre los pacientes reales con PI-RADS 3, los que tenían densidad de PSA **mayor a 0,20** tuvieron cáncer significativo en el **23 %** (8 de 35), y los que tenían **menos de 0,15**, en el **13 %** (6 de 47).

### Caso 05 · Prostatitis bacteriana aguda

Ninguno de los dos datasets incluye pacientes con infección aguda de la próstata. Este caso se respalda solo con las guías de la Asociación Europea de Urología sobre infecciones urológicas.

## Pruebas

`tests/components/clinicalCases/data/casesData.test.js` verifica que todo caso que informa la densidad de PSA informe también el volumen, y que ambos coincidan con su PSA. Esa prueba habría detectado la inconsistencia que tenía el caso 03.

## Limitaciones

- PI-CAI incluye pacientes de centros europeos a los que ya se les indicó una resonancia, no a la población general.
- NHANES describe a la población de Estados Unidos entre 2009 y 2010.
- Los casos se comparan con rangos, no se copian de pacientes individuales.
- El contenido clínico todavía debe revisarlo un profesional de la salud.
