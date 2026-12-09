import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Protege rutas privadas: si no hay sesión, redirige a /login
 * y guarda en ?returnUrl= la página a la que se quería entrar.
 *
 * Se usa take(1) porque Firebase tarda un instante en restaurar la sesión al recargar:
 * esperamos esa primera respuesta y recién ahí decidimos.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  return inject(AuthService).usuario$.pipe(
    take(1),
    map((usuario) =>
      usuario ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }),
    ),
  );
};

/** Lo contrario: login y registro solo tienen sentido sin sesión iniciada. */
export const invitadoGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService).usuario$.pipe(
    take(1),
    map((usuario) => (usuario ? router.createUrlTree(['/pokedex']) : true)),
  );
};
