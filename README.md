# Pokédex Final — Programación V

Examen final de **Programación V** (Analista Programador Universitario — Universidad Champagnat, 2026).

Aplicación web SPA hecha con **Angular 21** que consume la [PokeAPI](https://pokeapi.co/), permite buscar y filtrar Pokémon, y guardar una colección personal de favoritos en la nube con **Firebase**.

- **Sitio publicado:** https://pokedex-final-fermani.web.app
- **Autor:** Ignacio Fermani

## Funcionalidades

| Módulo | Descripción |
|---|---|
| **Autenticación** | Registro e inicio de sesión con email y contraseña (Firebase Authentication). Las rutas privadas están protegidas con *guards* de Angular. |
| **Buscador** | Listado de los 1025 Pokémon desde la PokeAPI, con filtros por nombre o número, tipo, generación y orden. Manejo de errores de red con opción de reintentar. |
| **Detalle** | Imagen oficial, tipos, descripción, datos físicos, habilidades y estadísticas base. |
| **Favoritos (CRUD)** | Alta, consulta, modificación y baja de favoritos en Cloud Firestore, sincronizados en tiempo real. Cada favorito tiene apodo, calificación de 1 a 5 estrellas y comentario. |
| **Exportación a PDF** *(funcionalidad extra)* | Reporte de favoritos con resumen, gráfico por tipo y tabla con imágenes, y ficha individual de cada Pokémon (jsPDF + jspdf-autotable). |

## Tecnologías

- Angular 21 (componentes standalone, signals, control flow `@if` / `@for`)
- TypeScript, RxJS
- TailwindCSS 4 + Spartan UI
- Firebase: Authentication, Cloud Firestore y Hosting (AngularFire 21)
- jsPDF + jspdf-autotable
- Node.js 24 LTS

## Cómo ejecutarlo en local

Requisitos: Node.js 24 LTS y Angular CLI 21.

```bash
npm install
npm start
```

Abrir http://localhost:4200

## Compilar y publicar

```bash
ng build
firebase deploy
```

`firebase deploy` publica el sitio en Firebase Hosting y las reglas de seguridad de Firestore (`firestore.rules`).

## Estructura del proyecto

```
src/app/
├── core/        → servicios, guards y modelos (lógica sin interfaz)
├── features/    → pantallas: auth, pokedex, favoritos
└── shared/      → componentes reutilizables
docs/
└── BITACORA.md  → proceso de desarrollo, decisiones y problemas resueltos
```

El detalle de la arquitectura y del proceso está en [docs/BITACORA.md](docs/BITACORA.md).
