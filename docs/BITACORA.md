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
