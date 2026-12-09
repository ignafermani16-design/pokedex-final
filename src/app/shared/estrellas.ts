import { Component, input, model } from '@angular/core';

/**
 * Calificación de 1 a 5 estrellas.
 * `valor` es un model(): permite binding bidireccional desde el padre con [(valor)]="..."
 * Con [soloLectura]="true" solo muestra la nota.
 */
@Component({
  selector: 'app-estrellas',
  template: `
    <div class="inline-flex" role="radiogroup" aria-label="Calificación">
      @for (n of [1, 2, 3, 4, 5]; track n) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="n === valor()"
          [attr.aria-label]="n + ' estrella' + (n > 1 ? 's' : '')"
          [disabled]="soloLectura()"
          (click)="valor.set(n)"
          class="text-xl leading-none transition enabled:hover:scale-110 disabled:cursor-default"
          [class]="n <= valor() ? 'text-yellow-400' : 'text-muted-foreground/40'"
        >★</button>
      }
    </div>
  `,
})
export class Estrellas {
  readonly valor = model(3);
  readonly soloLectura = input(false);
}
