import { Component, computed, input } from '@angular/core';
import { colorTipo, nombreTipo } from '../core/models/pokemon.model';

/** Etiqueta de color con el tipo de Pokémon en español. */
@Component({
  selector: 'app-tipo-badge',
  template: `
    <span
      class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold text-white shadow-sm"
      [style.background-color]="color()"
      >{{ nombre() }}</span
    >
  `,
})
export class TipoBadge {
  readonly tipo = input.required<string>();
  protected readonly nombre = computed(() => nombreTipo(this.tipo()));
  protected readonly color = computed(() => colorTipo(this.tipo()));
}
