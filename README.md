# PROSTA-SIM

Plataforma web de aprendizaje y simulación educativa sobre la próstata y sus patologías. Reúne contenidos teóricos, exploración anatómica, casos clínicos ficticios y evaluación de conocimientos.

> Proyecto con fines exclusivamente educativos. Los casos y contenidos no sustituyen la orientación de un profesional de la salud.

## Estado de los módulos

| Módulo | Descripción | Estado |
| --- | --- | --- |
| Autenticación | Registro, inicio y cierre de sesión con rutas protegidas | Implementado |
| Inicio (Dashboard) | Panel principal con acceso a los módulos | Implementado |
| Aprendizaje | Contenidos educativos organizados por temas | Implementado |
| Anatomía 3D | Exploración de las estructuras anatómicas de la próstata | Implementado |
| Casos clínicos | Escenarios clínicos ficticios con toma de decisiones | Implementado |
| Evaluaciones | Medición de conocimientos adquiridos | Implementado |
| Mi progreso | Seguimiento del avance académico del estudiante | Implementado |
| Tutor IA | Explicación del razonamiento de los casos clínicos y dudas sobre el curso | Interfaz implementada |

## Flujo de uso

```mermaid
flowchart TB
    subgraph acceso["🔐 Acceso"]
        direction LR
        A(["🏠 Bienvenida"]) --> B{"¿Tiene cuenta?"}
        B -- No --> C["📝 Registro"]
        B -- Sí --> D["🔑 Inicio de sesión"]
        C --> D
    end

    D --> E(["📊 Panel de inicio"])

    subgraph aprender["📚 Aprender"]
        direction TB
        F["📖 Aprendizaje"]
        G["🫀 Anatomía 3D"]
    end

    subgraph practicar["🩺 Practicar"]
        direction TB
        H["🩺 Casos clínicos"]
        I["✅ Evaluaciones"]
    end

    subgraph acompanamiento["🤝 Acompañamiento"]
        direction TB
        J["🤖 Tutor IA"]
        M["📈 Mi progreso"]
    end

    E --> aprender & practicar & acompanamiento

    H -. guarda el intento .-> DB[("🗄️ Supabase")]
    I -. guarda el resultado .-> DB
    DB -. alimenta .-> M

    classDef access fill:#E0F2FE,stroke:#0284C7,color:#0C4A6E
    classDef home fill:#EDE9FE,stroke:#7C3AED,color:#3B0764,stroke-width:2px
    classDef learn fill:#DCFCE7,stroke:#16A34A,color:#14532D
    classDef practice fill:#FEF3C7,stroke:#D97706,color:#78350F
    classDef support fill:#FCE7F3,stroke:#DB2777,color:#831843
    classDef data fill:#F1F5F9,stroke:#475569,color:#0F172A

    class A,B,C,D access
    class E home
    class F,G learn
    class H,I practice
    class J,M support
    class DB data

    style acceso fill:#F0F9FF,stroke:#0284C7,stroke-dasharray:4 3,color:#0C4A6E
    style aprender fill:#F0FDF4,stroke:#16A34A,stroke-dasharray:4 3,color:#14532D
    style practicar fill:#FFFBEB,stroke:#D97706,stroke-dasharray:4 3,color:#78350F
    style acompanamiento fill:#FDF2F8,stroke:#DB2777,stroke-dasharray:4 3,color:#831843
```

## Tecnologías

- [React 19](https://react.dev) con [Vite](https://vite.dev)
- [React Router](https://reactrouter.com) para la navegación
- [Supabase](https://supabase.com) para autenticación y base de datos (PostgreSQL)
- [React Three Fiber](https://r3f.docs.pmnd.rs) (Three.js) para los modelos 3D
- [Lucide React](https://lucide.dev) para los íconos
- [Vitest](https://vitest.dev) para las pruebas automáticas
- ESLint para el análisis estático del código

## Requisitos

- Node.js 22 (la versión exacta está en `.nvmrc`)
- npm
- Un proyecto de Supabase con su URL y su clave pública (anon key)

## Instalación y ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# Editar .env con las credenciales del proyecto de Supabase

# 3. Ejecutar en modo desarrollo
npm run dev
```

La aplicación queda disponible en la ruta que nos da al ejecutar el servidor.

### Variables de entorno

| Variable | Descripción |
| --- | --- |
| `VITE_SUPABASE_URL` | URL del proyecto de Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clave pública (anon key) del proyecto |

Si alguna de las dos falta, la aplicación muestra un error al iniciar.

### Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo |
| `npm run build` | Genera la versión de producción en `dist/` |
| `npm run preview` | Sirve localmente la versión de producción |
| `npm run lint` | Ejecuta ESLint sobre el proyecto |
| `npm test` | Ejecuta las pruebas automáticas con Vitest |
| `npm run test:coverage` | Corre las pruebas y genera el reporte de cobertura en `coverage/` |

## Estructura del proyecto

El código sigue una arquitectura cliente-servidor organizada en capas: presentación, lógica, integración y datos. La explicación completa, con el detalle de cada carpeta, está en la documentación ([`Docs/arquitectura.md`](Docs/arquitectura.md)).

```text
src/
├── App.jsx                  # Rutas y protección de rutas privadas
├── Dashboard.jsx            # Panel principal y navegación entre módulos
├── context/                 # Estado de la sesión
├── pages/                   # Inicio de sesión y registro
├── services/                # Comunicación con Supabase y con el Tutor IA
└── components/
    ├── landing/             # Página de bienvenida
    ├── learning/            # Aprendizaje
    ├── anatomy/             # Anatomía 3D
    ├── clinicalCases/       # Casos clínicos (ui, logic y data)
    ├── Evaluations/         # Evaluaciones
    ├── progress/            # Mi progreso
    └── tutor/               # Tutor IA
tests/                       # Pruebas automáticas; replica la estructura de src/
supabase/                    # Scripts SQL de las tablas
datasets/                    # Datasets públicos que respaldan los valores de los casos
```

## Pruebas

Las pruebas automáticas usan Vitest y Testing Library, y están en la carpeta `tests/`, que replica la estructura de `src/`.

```bash
npm test                 # Ejecuta todas las pruebas
npm run test:coverage    # Ejecuta las pruebas y genera el reporte de cobertura
```

Las pruebas no se conectan a Supabase: usan un cliente simulado (`tests/helpers/fakeSupabase.js`). El detalle está en [`Docs/pruebas.md`](Docs/pruebas.md).

## Documentación

La documentación completa está en la carpeta `Docs/` y se publica en GitBook.

## Base de datos

La aplicación no tiene un backend propio: el frontend se comunica directamente con Supabase.

- **Autenticación:** se usa Supabase Auth. Los usuarios se almacenan en `auth.users` y el nombre completo se guarda en los metadatos del usuario al registrarse.
- **Tabla `profiles`:** contiene la información de perfil de cada estudiante y se consulta por el `id` del usuario autenticado.
- **Tabla `clinical_case_attempts`:** guarda cada intento de un caso clínico. Se crea con el script `supabase/clinical_case_attempts.sql`.
- **Tabla `evaluation_attempts`:** guarda el resultado de cada evaluación. Se crea con el script `supabase/evaluation_attempts.sql`.
- Mi progreso consulta estas dos tablas para mostrar el avance del estudiante.
- **Seguridad:** como la clave pública viaja en el frontend, cada tabla debe tener habilitado Row Level Security (RLS) con políticas que limiten a cada estudiante a su propia información.

Los contenidos de Aprendizaje y las plantillas de Casos clínicos están en archivos de datos dentro de cada módulo.

Las historias de los casos clínicos son ficticias. En cuatro casos, la edad, el PSA y el volumen prostático salen de pacientes reales anonimizados del dataset público PI-CAI, filtrados para que cumplan la lección de cada caso; el detalle está en [`Docs/datos-de-los-casos.md`](Docs/datos-de-los-casos.md).
