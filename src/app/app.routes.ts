import { Routes } from '@angular/router';
import { authGuard, invitadoGuard } from './core/guards/auth.guard';

/**
 * Todas las páginas se cargan de forma diferida (lazy loading con loadComponent):
 * el navegador descarga el código de cada vista recién cuando se visita.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'pokedex' },

  // Públicas: el buscador del 2° parcial se puede usar sin cuenta.
  {
    path: 'pokedex',
    title: 'Pokédex',
    loadComponent: () => import('./features/pokedex/buscador').then((m) => m.Buscador),
  },

  // Solo para invitados (si ya hay sesión, redirige a /pokedex).
  {
    path: 'login',
    title: 'Iniciar sesión',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'registro',
    title: 'Crear cuenta',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./features/auth/registro').then((m) => m.Registro),
  },

  // Privadas: requieren sesión iniciada (authGuard).
  {
    path: 'pokemon/:id',
    title: 'Detalle',
    canActivate: [authGuard],
    loadComponent: () => import('./features/pokedex/detalle').then((m) => m.Detalle),
  },
  {
    path: 'favoritos',
    title: 'Mis favoritos',
    canActivate: [authGuard],
    loadComponent: () => import('./features/favoritos/favoritos').then((m) => m.Favoritos),
  },

  { path: '**', redirectTo: 'pokedex' },
];
