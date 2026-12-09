import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { AuthService } from '../../core/services/auth.service';
import { NotificacionService } from '../../core/services/notificacion.service';

/**
 * Login con formulario basado en plantilla: [(ngModel)] hace binding bidireccional
 * entre los inputs y las propiedades email / password.
 */
@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, HlmButton, HlmCardImports, HlmInput, HlmLabel],
  template: `
    <section hlmCard class="mx-auto mt-8 max-w-md">
      <div hlmCardHeader>
        <h1 hlmCardTitle class="text-xl">Iniciar sesión</h1>
        <p hlmCardDescription>Ingresá para guardar y administrar tus Pokémon favoritos.</p>
      </div>

      <form hlmCardContent class="flex flex-col gap-4" #form="ngForm" (ngSubmit)="ingresar()">
        <div class="flex flex-col gap-2">
          <label hlmLabel for="email">Email</label>
          <input hlmInput id="email" name="email" type="email" autocomplete="email"
                 required email [(ngModel)]="email" #emailCtrl="ngModel" />
          @if (emailCtrl.invalid && emailCtrl.touched) {
            <small class="text-destructive">Ingresá un email válido.</small>
          }
        </div>

        <div class="flex flex-col gap-2">
          <label hlmLabel for="password">Contraseña</label>
          <input hlmInput id="password" name="password" type="password" autocomplete="current-password"
                 required minlength="6" [(ngModel)]="password" #passCtrl="ngModel" />
          @if (passCtrl.invalid && passCtrl.touched) {
            <small class="text-destructive">Mínimo 6 caracteres.</small>
          }
        </div>

        @if (error()) {
          <p class="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{{ error() }}</p>
        }

        <button hlmBtn type="submit" [disabled]="form.invalid || cargando()">
          {{ cargando() ? 'Ingresando…' : 'Ingresar' }}
        </button>
        <p class="text-center text-sm text-muted-foreground">
          ¿No tenés cuenta? <a routerLink="/registro" class="underline">Registrate</a>
        </p>
      </form>
    </section>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notificaciones = inject(NotificacionService);

  /** Viene de la URL (?returnUrl=...) gracias a withComponentInputBinding(). */
  readonly returnUrl = input<string>();

  email = '';
  password = '';
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  async ingresar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      await this.auth.login(this.email, this.password);
      this.notificaciones.exito('¡Bienvenido/a!');
      await this.router.navigateByUrl(this.returnUrl() || '/pokedex');
    } catch (e) {
      this.error.set(this.auth.mensajeDeError(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
