# LEX-CORPUS — Portafolio de evidencias APT122

LEX-CORPUS es una plataforma web para abogados de las Corporaciones de Asistencia Judicial. Les ayuda a organizar sus causas y a mantener informados a sus clientes. Complementa el sistema oficial de gestión de causas (SAJ) y no lo reemplaza.

- **Equipo:** Emerson Jiménez Loaiza, Natanael Labrea y Sebastián González.
- **Docente:** Luis Bravo.
- **Tecnologías:** Angular 21, NestJS 11 y PostgreSQL 17.
- **Metodología:** Scrumban.

## Estado al 21 de noviembre de 2026

- 34 de 34 historias de usuario implementadas.
- 313 de 313 pruebas automatizadas aprobadas: 190 de backend y 123 de frontend.
- Cinco historias necesitan servicios externos para funcionar completas: correo, WhatsApp y Gemini. La aplicación todavía no está publicada en internet.

El detalle está en `Fase 2/Evidencias Proyecto/Documentacion/05_Estado_Implementacion_LEX_CORPUS.docx`.

## Mapa del repositorio

```text
Fase 1/
├── Evidencias Individuales/   Autoevaluaciones y diarios de reflexión de cada integrante
├── Evidencias Grupales/       Presentación, formativa, definición del proyecto (1.5) y planilla
└── Evidencias de proyecto/
    ├── Documentos de diseño/  Historias, casos de uso, DAS, diagramas y mockups (versión evaluada)
    └── Gestion de Proyecto/   Plan, acta, estados de avance, conflictos y stakeholders (versión evaluada)

Fase 2/
├── Evidencias Individuales/   Diarios de reflexión de cada integrante
├── Evidencias Grupales/       Guía 2.4, informe final 2.6, presentación y planilla de avance
└── Evidencias Proyecto/
    ├── Documentacion/
    │   ├── 01 a 03            Plan, casos y resultados de pruebas
    │   ├── 04                 Metodología Scrumban: backlog, tablero, cortes y reuniones
    │   ├── 05                 Estado de implementación
    │   ├── Diseño v2/         Historias y requisitos, casos de uso, DAS, diagramas y mockups
    │   └── Gestión v2/        Plan del proyecto, estados de avance, conflictos y stakeholders
    ├── Sistema Aplicacion/    Código fuente: frontend, backend, infraestructura e integraciones
    └── Base de Datos/         Modelo de datos y migraciones

Fase 3/
├── Evidencias Individuales/
└── Evidencias Grupales/
```

Los documentos de Fase 1 se conservan tal como fueron evaluados. Sus versiones mejoradas están en `Diseño v2` y `Gestión v2`.

## Cómo ejecutar la aplicación

Los pasos están en [`Fase 2/Evidencias Proyecto/Sistema Aplicacion/README.md`](<Fase 2/Evidencias Proyecto/Sistema Aplicacion/README.md>): levantar PostgreSQL, configurar y ejecutar el backend y el frontend, y correr las pruebas.

## Forma de trabajo con Git

- `main` es la rama estable.
- Los cambios se hacen en una rama aparte y llegan a `main` mediante una solicitud de cambios (pull request) revisada por otro integrante.
- Cada integrante sube su trabajo desde su propia cuenta, para que su aporte quede registrado.

## Convención de nombres

Para los archivos individuales, utiliza el patrón definido en la pauta:

`Apellido_Nombre_<fase>.<numero>_APT122_<NombreDocumento>Fase<fase>.docx`

Ejemplo: `Perez_Ana_1.2_APT122_DiarioReflexionFase1.docx`.

No subas contraseñas, datos personales sensibles ni archivos temporales.
