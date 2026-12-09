# Bitácora de desarrollo — Pokédex Final (Programación V, 2026)

Registro del proceso para armar el informe técnico (Actividad 5).
Cada entrada: qué se hizo, comandos usados, decisiones y problemas encontrados.

---

## Paso 1 — Entorno

Versiones verificadas:

| Herramienta | Versión |
|---|---|
| Node.js | 24.15.0 (el parcial pide 24.16.0 LTS; **actualizar antes de entregar**) |
| npm | 11.12.1 |
| Angular CLI | 21.2.13 |
| Git | 2.45.1 |

## Paso 2 — Creación del proyecto

```bash
ng new pokedex-final --style=tailwind --routing --ssr=false --skip-tests
```

- `--style=tailwind`: Angular 21 ya integra TailwindCSS v4 (vía PostCSS) desde el generador.
- `--ssr=false`: la app es una SPA pura servida desde Firebase Hosting; no necesita server-side rendering.

### Dependencias agregadas

```bash
npm i @angular/fire@21 firebase@12 jspdf jspdf-autotable
npm i -D @spartan-ng/cli
```

**Problema 1:** `npm i @angular/fire` (sin versión) falló con `ERESOLVE`.
**Causa:** la última versión de AngularFire (22.x) requiere Angular 22, y el examen exige Angular 21.
**Solución:** instalar explícitamente `@angular/fire@21`.

**Problema 2:** quedaron dos copias de Firebase (`firebase@13` en la raíz y `firebase@12` dentro de AngularFire).
Con dos copias, la app inicializada por una no es visible para la otra (error "No Firebase App '[DEFAULT]' has been created").
**Solución:** `npm i firebase@12` para que todo use una única versión (`npm ls firebase` lo confirma).

### Spartan UI

```bash
ng g @spartan-ng/cli:init --theme=zinc
ng g @spartan-ng/cli:ui button   # también: input, card, label, badge
```

**Problema 3:** el generador `ui` se quedaba esperando una respuesta interactiva ("What import alias...").
**Solución:** crear a mano `components.json` en la raíz con `{ "componentsPath": "libs/ui", "importAlias": "@spartan-ng/helm" }`.

Spartan funciona en dos capas:
- **brain** (`@spartan-ng/brain`): comportamiento y accesibilidad, sin estilos (paquete npm).
- **helm** (`libs/ui/*`): estilos Tailwind; el código se copia al proyecto y se puede modificar. Se importa con el alias `@spartan-ng/helm/<componente>` (configurado en `tsconfig.json > paths`).

---

## Paso 3 — Arquitectura del proyecto

```
src/
├── environments/environment.ts      → URL de la PokeAPI + configuración de Firebase
└── app/
    ├── app.config.ts                → providers: Router, HttpClient, Firebase (App, Auth, Firestore)
    ├── app.routes.ts                → rutas con lazy loading y guards
    ├── app.ts                       → layout: barra de navegación + <router-outlet> + notificaciones
    ├── core/                        → lógica sin interfaz (se usa en toda la app)
    │   ├── guards/auth.guard.ts     → authGuard (rutas privadas) e invitadoGuard (login/registro)
    │   ├── models/                  → interfaces TypeScript (Pokémon, Favorito) y constantes
    │   └── services/
    │       ├── auth.service.ts          → Firebase Authentication
    │       ├── pokemon.service.ts       → PokeAPI con HttpClient
    │       ├── favoritos.service.ts     → CRUD en Cloud Firestore
    │       ├── pdf.service.ts           → FUNCIONALIDAD EXTRA: reportes PDF (jsPDF)
    │       └── notificacion.service.ts  → mensajes emergentes (toasts)
    ├── features/                    → una carpeta por pantalla
    │   ├── auth/login.ts, registro.ts
    │   ├── pokedex/buscador.ts, detalle.ts
    │   └── favoritos/favoritos.ts
    └── shared/                      → componentes reutilizables: tipo-badge, estrellas
```

### Decisiones de arquitectura

| Decisión | Por qué |
|---|---|
| **Componentes standalone** (sin NgModules) | Es el estándar desde Angular 17; cada componente declara sus propias dependencias en `imports`. La "modularización" se hace por carpetas (`core`, `features`, `shared`) y con lazy loading. |
| **Lazy loading** (`loadComponent`) en todas las rutas | Cada pantalla es un archivo JS aparte que se descarga recién al visitarla. La carga inicial es más liviana. |
| **Servicios con `providedIn: 'root'`** | Una única instancia compartida (singleton). Los componentes no hablan con Firebase ni con la API: lo hacen a través de servicios (separación de responsabilidades). |
| **Signals + RxJS** | Los datos asíncronos (HTTP, Firestore) llegan como Observables y se convierten a *signals* con `toSignal()`, que se desuscribe solo cuando el componente se destruye → **no hay fugas de memoria**. Donde hay un `subscribe()` manual se usa `takeUntilDestroyed()`. |
| **Control flow `@if` / `@for` / `@switch`** | Es la sintaxis actual de las directivas estructurales (reemplaza a `*ngIf` / `*ngFor` / `ngSwitch`). `@for` obliga a usar `track`, que mejora el rendimiento al re-renderizar listas. |
| **Formularios de los dos tipos** | *Template-driven* con `[(ngModel)]` (binding bidireccional) en login, alta y edición de favoritos; *reactivos* (`FormBuilder` + `Validators`) en registro y buscador. |
| **Binding bidireccional propio** | El componente `<app-estrellas>` usa `model()`, lo que permite `[(valor)]="nota"` desde el padre. |
| **SDK modular de Firebase** (`firebase/auth`, `firebase/firestore`) + `rxfire` | AngularFire provee las instancias (`inject(Auth)`, `inject(Firestore)`); las operaciones se hacen con las funciones del SDK oficial y `rxfire` las convierte en Observables (`authState`, `collectionData`). |
| **jsPDF con `import()` dinámico** | jsPDF pesa ~400 kB. Se descarga solo cuando el usuario genera un PDF, no en la carga inicial. |

## Paso 4 — Autenticación y Guards (Actividad 1)

- `AuthService` expone `usuario$` (Observable) y `usuario` (signal) usando `authState()`, que emite cada vez que cambia la sesión.
- **Registro:** `createUserWithEmailAndPassword` → `updateProfile` (guarda el nombre) → crea el documento `usuarios/{uid}` en Firestore.
- **Login:** `signInWithEmailAndPassword`. Si venía redirigido por el guard, vuelve a la página original (`?returnUrl=`).
- **Errores:** los códigos de Firebase (`auth/invalid-credential`, `auth/email-already-in-use`, etc.) se traducen a mensajes en español.
- **Guards funcionales (`CanActivateFn`):**
  - `authGuard` → protege `/pokemon/:id` y `/favoritos`. Sin sesión redirige a `/login?returnUrl=...`.
  - `invitadoGuard` → si ya hay sesión, `/login` y `/registro` redirigen a `/pokedex`.
  - Usan `take(1)` sobre `usuario$`: al recargar la página Firebase tarda un instante en restaurar la sesión; el guard espera esa primera respuesta antes de decidir (si no, echaría al usuario logueado).

**Prueba realizada:** entrar directo a `http://localhost:4200/favoritos` sin sesión → redirige a `/login?returnUrl=%2Ffavoritos`. ✔

## Paso 5 — Buscador con la PokeAPI (Actividad 3)

Endpoints usados:

| Endpoint | Para qué |
|---|---|
| `GET /pokemon?limit=1025` | Listado completo (nombre + URL) en una sola petición |
| `GET /type/{tipo}` | Ids de todos los Pokémon de un tipo (filtro por tipo) |
| `GET /pokemon/{id}` | Detalle: tipos, estadísticas, altura, peso, habilidades |
| `GET /pokemon-species/{id}` | Descripción de la Pokédex en español |

Filtros: **nombre o número** (con `debounceTime(250)` para no filtrar en cada tecla), **tipo**, **generación** (por rango de ids) y **orden** (número o nombre, ascendente/descendente). Paginación de 24 por página.

Técnicas RxJS aplicadas:
- `map` → transforma la respuesta cruda de la API a nuestras interfaces (`PokemonResumen`, `PokemonDetalle`).
- `retry({ count: 2, delay: 800 })` → reintenta ante cortes de red momentáneos.
- `catchError` → convierte el error HTTP en un mensaje claro (sin conexión / 404 / API caída) que se muestra con un botón **Reintentar**.
- `shareReplay(1)` → cachea: volver al buscador no repite la petición.
- `switchMap` → si el usuario cambia de tipo rápido, cancela la petición anterior.
- `forkJoin` → pide en paralelo el detalle de los 24 Pokémon visibles para mostrar sus tipos.

Los filtros se guardan en un servicio (`EstadoBuscador`): al ir al detalle y volver, el buscador queda como estaba.

**Prueba realizada:** tipo Fuego + Generación I → 12 resultados (Charmander … Moltres). ✔

## Paso 6 — CRUD de favoritos en Firestore (Actividad 2)

Estructura de datos:

```
usuarios (colección)
 └── {uid} (documento: nombre, email, creadoEn)
      └── favoritos (subcolección)
           └── {pokemonId} (documento)
                pokemonId: number, nombre: string, imagen: string, tipos: string[],
                apodo: string, nota: number (1-5), comentario: string,
                creadoEn: timestamp, actualizadoEn: timestamp
```

| Operación | Dónde | Función del SDK |
|---|---|---|
| **Create** | Detalle (formulario) y panel (alta rápida por nombre/número) | `setDoc` (id = número del Pokémon → no se duplica) |
| **Read** | Panel de favoritos, en tiempo real | `collectionData` (listener `onSnapshot`) + `orderBy('creadoEn')` |
| **Update** | Panel → Editar apodo, nota y comentario | `updateDoc` |
| **Delete** | Panel → Eliminar (con confirmación) | `deleteDoc` (borrado físico) |

- El tipado se controla en TypeScript (`Favorito`, `NuevoFavorito`, `CambiosFavorito`) **y también en el servidor** con las reglas de `firestore.rules` (tipos de datos, nota entre 1 y 5, largo máximo de textos).
- Las reglas solo permiten que cada usuario lea y escriba **sus propios** datos.

## Paso 7 — Funcionalidad extra: exportación a PDF (Actividad 4)

Autor: Ignacio Fermani. Librerías: `jspdf` + `jspdf-autotable`.

1. **Reporte de favoritos** (botón en *Mis favoritos*):
   - Encabezado con título, usuario y fecha.
   - Tarjetas de resumen: total, calificación promedio y tipo más frecuente.
   - Gráfico de barras dibujado con jsPDF: cantidad de favoritos por tipo, con el color de cada tipo.
   - Tabla (autoTable) con imagen de cada Pokémon, número, nombre, apodo, tipos, calificación en estrellas, comentario y fecha.
   - Pie de página con numeración "Página X de Y".
   - Respeta el filtro y el orden que el usuario tenga aplicados en el panel.
2. **Ficha individual** (botón en el detalle): imagen oficial, tipos como etiquetas de color, datos, descripción y barras de estadísticas.

Detalles técnicos:
- jsPDF no acepta URLs de imágenes: se descargan con `fetch`, se convierten a base64 con `FileReader` y recién ahí se insertan (`addImage`). Si una imagen falla, el PDF se genera igual sin ella.
- Las fuentes estándar de PDF no tienen el carácter ★, así que las estrellas se dibujan como polígonos de 10 puntos (`doc.lines`).
- Carga diferida con `import()` → no afecta el tiempo de carga inicial.

## Paso 8 — Build de producción

```bash
ng build
```

**Problema 4:** avisos "CommonJS or AMD dependencies can cause optimization bailouts" por dependencias internas de jsPDF (`html2canvas`, `canvg`, `core-js`...).
**Solución:** declararlas en `angular.json > allowedCommonJsDependencies`.

**Problema 5:** aviso de presupuesto: el bundle inicial pesa 942 kB (245 kB comprimido) y el límite por defecto es 500 kB. El peso viene del SDK de Firebase (Auth + Firestore).
**Solución:** subir el presupuesto a 1.2 MB (aviso) / 1.5 MB (error). jsPDF no suma porque se carga en diferido.

**Problema 6:** en el navegador la app quedaba en blanco con `No Firebase App '[DEFAULT]' has been created`.
**Causa:** aunque `npm ls firebase` mostraba una sola versión, en `node_modules/@angular/fire/node_modules/@firebase` habían quedado paquetes de la instalación anterior (Problema 2). AngularFire inicializaba la app en una copia y `getAuth()` la buscaba en la otra.
**Solución:** borrar `node_modules`, `package-lock.json` y la caché `.angular`, y correr `npm install` de cero.

Resultado: build de producción sin errores ni avisos.

## Paso 9 — Firebase, despliegue y pruebas finales

- Proyecto de Firebase **pokedex-final-fermani** (plan gratuito Spark): Authentication con email/contraseña y Cloud Firestore en `southamerica-east1` (modo producción).
- Reglas de seguridad publicadas con `firebase deploy --only firestore:rules`.
- Sitio publicado con `ng build` + `firebase deploy --only hosting` → https://pokedex-final-fermani.web.app
- Repositorio: https://github.com/ignafermani16-design/pokedex-final

Pruebas realizadas sobre el Firebase real:
- Registro e inicio de sesión ✔
- Alta de favoritos desde el detalle y por alta rápida; un duplicado muestra aviso ✔
- Lista en tiempo real con resumen ✔
- Edición de apodo, estrellas y comentario (guarda fecha de edición) ✔
- Eliminación con confirmación ✔
- Reporte PDF de favoritos y ficha PDF individual ✔
- En producción, `/favoritos` sin sesión redirige al login ✔
- Sin conexión a la PokeAPI se muestra el mensaje de error con "Reintentar" ✔

## Paso 10 — Informe (Actividad 5)

`docs/Informe-Pokedex-Final-Fermani.pdf`: carátula, índice, introducción, detalle de funcionalidades con capturas (`docs/capturas/`), decisiones de arquitectura, guía de uso y conclusión.
