import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { AuthService } from '../../core/services/auth.service';
import { NotificacionService } from '../../core/services/notificacion.service';

/** Validador a nivel de grupo: las dos contraseñas deben coincidir. */
function contrasenasIguales(grupo: AbstractControl): ValidationErrors | null {
  const { password, confirmacion } = grupo.value as { password: string; confirmacion: string };
  return password === confirmacion ? null : { noCoinciden: true };
}

/** Registro con formulario reactivo (FormBuilder + Validators). */
@Component({
  selector: 'app-registro',
  imports: [ReactiveFormsModule, RouterLink, HlmButton, HlmCardImports, HlmInput, HlmLabel],
  template: `
    <section hlmCard class="mx-auto mt-8 max-w-md">
      <div hlmCardHeader>
        <h1 hlmCardTitle class="text-xl">Crear cuenta</h1>
        <p hlmCardDescription>Registrate con tu email para empezar tu colección.</p>
      </div>

      <form hlmCardContent class="flex flex-col gap-4" [formGroup]="form" (ngSubmit)="registrar()">
        <div class="flex flex-col gap-2">
          <label hlmLabel for="nombre">Nombre</label>
          <input hlmInput id="nombre" formControlName="nombre" autocomplete="name" />
          @if (form.controls.nombre.invalid && form.controls.nombre.touched) {
            <small class="text-destructive">Ingresá tu nombre (2 a 40 caracteres).</small>
          }
        </div>

        <div class="flex flex-col gap-2">
          <label hlmLabel for="email">Email</label>
          <input hlmInput id="email" type="email" formControlName="email" autocomplete="email" />
          @if (form.controls.email.invalid && form.controls.email.touched) {
            <small class="text-destructive">Ingresá un email válido.</small>
          }
        </div>

        <div class="flex flex-col gap-2">
          <label hlmLabel for="password">Contraseña</label>
          <input hlmInput id="password" type="password" formControlName="password" autocomplete="new-password" />
          @if (form.controls.password.invalid && form.controls.password.touched) {
            <small class="text-destructive">Mínimo 6 caracteres.</small>
          }
        </div>

        <div class="flex flex-col gap-2">
          <label hlmLabel for="confirmacion">Repetir contraseña</label>
          <input hlmInput id="confirmacion" type="password" formControlName="confirmacion" autocomplete="new-password" />
          @if (form.hasError('noCoinciden') && form.controls.confirmacion.touched) {
            <small class="text-destructive">Las contraseñas no coinciden.</small>
          }
        </div>

        @if (error()) {
          <p class="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{{ error() }}</p>
        }

        <button hlmBtn type="submit" [disabled]="form.invalid || cargando()">
          {{ cargando() ? 'Creando cuenta…' : 'Crear cuenta' }}
        </button>
        <p class="text-center text-sm text-muted-foreground">
          ¿Ya tenés cuenta? <a routerLink="/login" class="underline">Ingresá</a>
        </p>
      </form>
    </section>
  `,
})
export class Registro {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notificaciones = inject(NotificacionService);

  readonly form = inject(NonNullableFormBuilder).group(
    {
      nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(40)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmacion: ['', Validators.required],
    },
    { validators: contrasenasIguales },
  );

  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  async registrar(): Promise<void> {
    if (this.form.invalid) return;
    const { nombre, email, password } = this.form.getRawValue();
    this.cargando.set(true);
    this.error.set(null);
    try {
      await this.auth.registrar(nombre.trim(), email, password);
      this.notificaciones.exito('Cuenta creada. ¡Bienvenido/a!');
      await this.router.navigate(['/pokedex']);
    } catch (e) {
      this.error.set(this.auth.mensajeDeError(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
