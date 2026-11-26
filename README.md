# iaTutorEDU — Frontend

**IA cuando quieras. Humanos cuando los necesites.**

Plataforma web de acompañamiento académico que combina un tutor de inteligencia artificial, tutorías con especialistas humanos y seguimiento por asesores académicos.

Proyecto desarrollado para la unidad de aprendizaje **Ingeniería de Software para Sistemas Inteligentes**, de la carrera de Ingeniería en Inteligencia Artificial, ESCOM — Instituto Politécnico Nacional, grupo 6BM1.

## Tecnologías

| Tecnología | Uso |
| --- | --- |
| Angular 22 | Framework del frontend y componentes standalone |
| TypeScript 6 | Lógica y tipado de la aplicación |
| HTML y SCSS | Interfaces, diseño responsivo y temas |
| Angular Router | Navegación y restricciones de rutas de demostración |
| Angular Signals y Forms | Estado reactivo y formularios |
| RxJS | Herramientas reactivas disponibles en el proyecto |
| MediaDevices API | Captura local de cámara, micrófono y pantalla |

## Funcionalidades

La aplicación cuenta con tres perfiles de usuario, interfaces adaptadas a cada rol y un sistema de temas claro y oscuro que conserva la preferencia del usuario.

### Alumno

- Panel principal y evaluación diagnóstica inicial.
- Tutor IA con interfaz de chat, historial y acciones de aprendizaje.
- Plan de estudio, ejercicios, evaluaciones y progreso académico.
- Reserva de tutorías con especialistas humanos.
- Sala de videollamada de prueba con Tutor IA o tutor humano.
- Membresías, monedero digital y soporte académico de demostración.

### Tutor humano

- Panel principal, agenda y disponibilidad de horarios.
- Gestión de solicitudes y alumnos atendidos.
- Inicio de sesiones de videollamada de prueba.
- Registro de informes de cierre de sesión.

### Asesor académico

- Panel principal y gestión de expedientes académicos (CRM).
- Alertas de inactividad y seguimiento de alumnos.
- Consulta y ajuste de planes académicos.
- Informes, foro de soporte e indicadores SLA de demostración.

### Funcionalidades generales

- Página pública de bienvenida.
- Registro, inicio y cierre de sesión de demostración para los tres roles.
- Interfaz de recuperación de contraseña.
- Navegación según el rol y diseño responsivo.
- Modo claro y oscuro.

## Requisitos

- Git, para clonar el repositorio.
- Node.js compatible con Angular 22, según el `package-lock.json`: `22.22.3` o superior dentro de la rama 22, `24.15.0` o superior dentro de la rama 24, o `26.0.0` o superior.
- npm incluido con Node.js. El proyecto declara `npm@11.20.0` como gestor de paquetes de referencia.
- Navegador moderno, preferentemente Chrome o Edge para probar las funciones multimedia.
- Visual Studio Code (recomendado).
- Angular CLI global es opcional; las dependencias incluyen la CLI local.

Para comprobar la instalación:

```powershell
node --version
npm.cmd --version
git --version
```

No es necesario instalar Java, Maven o MySQL para ejecutar exclusivamente esta versión de demostración del frontend.

## Puesta en marcha

### 1. Clonar el repositorio

En GitHub, abre el menú **Code → HTTPS** y copia la URL del repositorio. Si es privado, primero acepta la invitación de colaboración e inicia sesión con tu cuenta autorizada.

```powershell
git clone URL_DEL_REPOSITORIO
```

Sustituye `URL_DEL_REPOSITORIO` por la URL copiada. Entra en la carpeta creada y ábrela en Visual Studio Code. La raíz debe contener `angular.json`, `package.json` y `package-lock.json`.

### 2. Instalar las dependencias

Desde la terminal de Visual Studio Code, en la raíz del proyecto:

```powershell
npm.cmd ci
```

Este comando instala las versiones de las dependencias definidas en el archivo `package-lock.json`. No es necesario copiar ni subir la carpeta `node_modules`.

### 3. Ejecutar el servidor de desarrollo

En Windows, si Angular CLI está instalado globalmente:

```powershell
ng.cmd serve --open
```

Si no se reconoce `ng.cmd`, utiliza la versión local del proyecto:

```powershell
npx.cmd ng serve --open
```

En macOS o Linux, utiliza `npm ci` y `npx ng serve --open`.

La aplicación se abrirá en [http://localhost:4200](http://localhost:4200). Los cambios en el código se reflejan automáticamente durante el desarrollo.

Para detener el servidor, presiona `Ctrl + C`.

## Cuentas de prueba

La versión actual incluye las siguientes cuentas ficticias para probar las interfaces sin necesidad de un backend:

| Rol | Correo electrónico | Contraseña |
| --- | --- | --- |
| Alumno | `alumno@demo.local` | `Demo1234!` |
| Tutor humano | `tutor@demo.local` | `Demo1234!` |
| Asesor académico | `asesor@demo.local` | `Demo1234!` |

También se puede registrar una cuenta ficticia desde la interfaz. Al registrarse como alumno, se accede a la evaluación diagnóstica.

> **Importante:** estas credenciales son exclusivamente de demostración. No introducir datos personales reales, datos de menores, contraseñas reutilizadas ni información bancaria.

## Prueba de videollamadas

El componente de videollamada es reutilizable y se puede abrir desde:

| Rol | Ruta dentro de la aplicación |
| --- | --- |
| Alumno — Tutor IA | Tutor IA → Videollamada de prueba |
| Alumno — Tutor humano | Reservar tutoría → Confirmar reserva → Mis tutorías programadas → Abrir sala de prueba |
| Tutor humano | Mi agenda → Iniciar videollamada |

La sala incluye vista previa local de cámara, controles de micrófono, captura de pantalla, temporizador, chat local y finalización de sesión. Desde la agenda del tutor se puede registrar el informe de cierre al finalizar.

El navegador solicitará permisos para utilizar los dispositivos. La captura depende de la compatibilidad del navegador y debe ejecutarse en `localhost` o bajo HTTPS.

> **Alcance actual:** no existe todavía transmisión de audio y video entre usuarios ni conversación con un avatar de IA conectado a un servicio real. Las reservas y los informes se manejan como demostración local.

## Estructura del proyecto

```text
src/
├── app/
│   ├── core/
│   │   ├── guards/
│   │   │   └── role.guard.ts
│   │   └── services/
│   │       ├── auth.service.ts
│   │       └── theme.service.ts
│   ├── layout/
│   │   └── student-layout/
│   ├── pages/
│   │   ├── access/
│   │   ├── dashboard/
│   │   ├── diagnostic/
│   │   ├── tutor-chat/
│   │   ├── study-plan/
│   │   ├── exercises/
│   │   ├── evaluations/
│   │   ├── progress/
│   │   ├── tutor-booking/
│   │   ├── chat-history/
│   │   ├── membership/
│   │   ├── wallet/
│   │   ├── support/
│   │   └── staff/
│   ├── shared/
│   │   └── components/
│   │       └── video-call/
│   ├── app.config.ts
│   └── app.routes.ts
│   └── ...
├── styles.scss
└── main.ts
```

- `core/`: servicios de autenticación de demostración, temas y guards.
- `layout/`: estructura de navegación del alumno.
- `pages/`: pantallas de acceso, alumno, tutor y asesor.
- `shared/`: componentes reutilizables, incluyendo la sala de videollamada.
- `app.routes.ts`: configuración de rutas.
- `styles.scss`: variables globales de diseño y temas.

## Comandos útiles

| Comando (Windows) | Descripción |
| --- | --- |
| `npm.cmd ci` | Instalar dependencias del lockfile |
| `npm.cmd start` | Iniciar servidor de desarrollo |
| `npx.cmd ng serve --open` | Iniciar servidor y abrir el navegador |
| `npm.cmd run build` | Generar la compilación de la aplicación |
| `npm.cmd test` | Ejecutar las pruebas configuradas |

## Estado del proyecto e integración con el backend

El frontend está preparado como una demostración navegable. No necesita variables de entorno ni conexión con una base de datos para ejecutarse en su estado actual. Los datos de ejemplo y determinadas acciones se mantienen en el navegador; no existe sincronización real entre cuentas o dispositivos.

La integración con el backend se realizará en coordinación con el equipo. Quedan pendientes:

- Autenticación y autorización reales en el servidor, verificación de tutores y asesores y recuperación de contraseña por correo.
- Conexión con las APIs y la base de datos.
- Tutor IA, RAG, generación dinámica de ejercicios y análisis de documentos.
- Sincronización de diagnósticos, planes, progreso, expedientes, agenda y soporte.
- Videollamadas en tiempo real, señalización y comunicación entre participantes.
- Pagos reales, membresías, monedero y facturación.
- Alertas e indicadores SLA calculados con información real.
- Consentimiento y protección de datos de estudiantes menores de edad.

Los guards y la autenticación local únicamente ilustran los flujos de acceso; no constituyen mecanismos de seguridad de producción. No almacenar claves privadas ni credenciales de servicios en el código del frontend.

## Colaboración

Antes de modificar el código, actualiza tu rama principal y crea una rama de trabajo:

```powershell
git switch main
git pull
git switch -c feature/nombre-de-la-funcionalidad
```

Después de realizar y revisar los cambios:

```powershell
git add .
git status
git commit -m "Descripcion de los cambios"
git push -u origin feature/nombre-de-la-funcionalidad
```

Abre un Pull Request hacia `main` para que el equipo pueda revisar la modificación antes de integrarla.

No incluir `node_modules`, `.angular`, `dist`, archivos `.env`, claves de API ni contraseñas privadas en el repositorio.

## Equipo

**ESCOM — IPN | Ingeniería en Inteligencia Artificial | 6BM1**

- Arana Acosta Shantal Vanessa.
- Domínguez Jiménez Ana Andrea.
- Rojas Muciño Cecilia — Frontend.
- García Alvarado Héctor Giovani.
- González González Alan.

**Profesor:** Chadwick Carreto Arellano.

---

Proyecto académico en desarrollo. No constituye un servicio educativo en producción ni implica afiliación oficial con los programas educativos externos que pueda mencionar.
