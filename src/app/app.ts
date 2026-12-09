import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { AuthService } from './core/services/auth.service';
import { NotificacionService } from './core/services/notificacion.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, HlmButton],
  template: `
    <header class="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <nav class="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
        <a routerLink="/pokedex" class="mr-4 flex items-center gap-2 text-lg font-bold">
          <span class="inline-block size-6 rounded-full border-4 border-foreground bg-red-500"></span>
          Pokédex
        </a>

        <a hlmBtn variant="ghost" routerLink="/pokedex" routerLinkActive="bg-muted">Buscar</a>
        @if (auth.usuario()) {
          <a hlmBtn variant="ghost" routerLink="/favoritos" routerLinkActive="bg-muted">Mis favoritos</a>
        }

        <div class="ml-auto flex items-center gap-2">
          @switch (auth.usuario()) {
            @case (undefined) {
              <span class="text-sm text-muted-foreground">…</span>
            }
            @case (null) {
              <a hlmBtn variant="ghost" routerLink="/login">Ingresar</a>
              <a hlmBtn routerLink="/registro">Crear cuenta</a>
            }
            @default {
              <span class="hidden text-sm text-muted-foreground sm:inline">
                Hola, {{ auth.usuario()?.displayName || auth.usuario()?.email }}
              </span>
              <button hlmBtn variant="outline" (click)="salir()">Salir</button>
            }
          }
        </div>
      </nav>
    </header>

    <main class="mx-auto max-w-6xl px-4 py-6">
      <router-outlet />
    </main>

    <!-- Notificaciones (toasts) -->
    <div class="fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2" aria-live="polite">
      @for (n of notificaciones.notificaciones(); track n.id) {
        <div
          class="flex items-start gap-3 rounded-lg border bg-card p-3 text-sm shadow-lg"
          [class.border-green-500]="n.tipo === 'exito'"
          [class.border-red-500]="n.tipo === 'error'"
        >
          <span class="flex-1">{{ n.mensaje }}</span>
          <button class="text-muted-foreground hover:text-foreground" (click)="notificaciones.cerrar(n.id)" aria-label="Cerrar">✕</button>
        </div>
      }
    </div>
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  async salir(): Promise<void> {
    await this.auth.logout();
    this.notificaciones.info('Sesión cerrada.');
    await this.router.navigate(['/login']);
  }
}
