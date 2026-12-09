import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { PokemonDetalle, TOTAL_POKEMON, colorTipo } from '../../core/models/pokemon.model';
import { FavoritosService } from '../../core/services/favoritos.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { PdfService } from '../../core/services/pdf.service';
import { PokemonService } from '../../core/services/pokemon.service';
import { Estrellas } from '../../shared/estrellas';
import { TipoBadge } from '../../shared/tipo-badge';

interface EstadoDetalle {
  cargando: boolean;
  error: string | null;
  pokemon: PokemonDetalle | null;
}

@Component({
  selector: 'app-detalle',
  imports: [FormsModule, RouterLink, HlmButton, HlmCardImports, HlmInput, HlmLabel, TipoBadge, Estrellas],
  template: `
    <div class="mb-4 flex items-center justify-between gap-2">
      <a hlmBtn variant="ghost" routerLink="/pokedex">← Volver al buscador</a>
      <div class="flex gap-2">
        <a hlmBtn variant="outline" size="sm" [routerLink]="['/pokemon', anterior()]">‹ #{{ anterior() }}</a>
        <a hlmBtn variant="outline" size="sm" [routerLink]="['/pokemon', siguiente()]">#{{ siguiente() }} ›</a>
      </div>
    </div>

    @if (estado().cargando) {
      <div class="h-96 animate-pulse rounded-xl bg-muted"></div>
    } @else if (estado().error) {
      <div class="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center text-destructive">
        {{ estado().error }}
      </div>
    } @else if (estado().pokemon; as p) {
      <div class="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <!-- Imagen y datos básicos -->
        <section hlmCard class="items-center text-center"
                 [style.background]="'linear-gradient(180deg,' + color() + '33, transparent 60%)'">
          <span class="text-sm text-muted-foreground">#{{ p.id.toString().padStart(4, '0') }}</span>
          <h1 class="text-3xl font-bold capitalize">{{ p.nombre }}</h1>
          <div class="flex gap-2">
            @for (t of p.tipos; track t) { <app-tipo-badge [tipo]="t" /> }
          </div>
          <img [src]="p.imagen" [alt]="p.nombre" class="size-64 object-contain drop-shadow-xl" />
          <p class="max-w-md px-6 text-sm text-muted-foreground">{{ descripcion() }}</p>
          <dl class="grid w-full grid-cols-3 gap-2 px-6 text-sm">
            <div><dt class="text-muted-foreground">Altura</dt><dd class="font-semibold">{{ p.alturaM }} m</dd></div>
            <div><dt class="text-muted-foreground">Peso</dt><dd class="font-semibold">{{ p.pesoKg }} kg</dd></div>
            <div><dt class="text-muted-foreground">Habilidades</dt><dd class="font-semibold capitalize">{{ p.habilidades.join(', ') }}</dd></div>
          </dl>
          <button hlmBtn variant="outline" (click)="descargarFicha(p)" [disabled]="generandoPdf()">
            {{ generandoPdf() ? 'Generando…' : '📄 Descargar ficha en PDF' }}
          </button>
        </section>

        <div class="flex flex-col gap-6">
          <!-- Estadísticas base -->
          <section hlmCard>
            <div hlmCardHeader><h2 hlmCardTitle>Estadísticas base</h2></div>
            <div hlmCardContent class="flex flex-col gap-2">
              @for (s of p.estadisticas; track s.nombre) {
                <div class="grid grid-cols-[6rem_2.5rem_1fr] items-center gap-2 text-sm">
                  <span class="text-muted-foreground">{{ s.nombre }}</span>
                  <span class="text-right font-semibold">{{ s.valor }}</span>
                  <div class="h-2 overflow-hidden rounded-full bg-muted">
                    <div class="h-full rounded-full" [style.width.%]="(s.valor / 255) * 100" [style.background-color]="color()"></div>
                  </div>
                </div>
              }
              <p class="mt-1 text-right text-sm">Total: <b>{{ totalStats() }}</b></p>
            </div>
          </section>

          <!-- Alta en favoritos (CREATE) -->
          <section hlmCard>
            <div hlmCardHeader>
              <h2 hlmCardTitle>Mis favoritos</h2>
              <p hlmCardDescription>Guardalo con un apodo, tu calificación y un comentario.</p>
            </div>
            <div hlmCardContent>
              @if (esFavorito()) {
                <p class="mb-3 text-sm">⭐ Este Pokémon ya está en tus favoritos.</p>
                <a hlmBtn variant="outline" routerLink="/favoritos">Ver / editar en Mis favoritos</a>
              } @else {
                <form class="flex flex-col gap-4" #form="ngForm" (ngSubmit)="agregar(p)">
                  <div class="flex flex-col gap-2">
                    <label hlmLabel for="apodo">Apodo (opcional)</label>
                    <input hlmInput id="apodo" name="apodo" maxlength="40" [(ngModel)]="apodo" placeholder="Ej: Chispita" />
                  </div>
                  <div class="flex flex-col gap-2">
                    <span hlmLabel>Calificación</span>
                    <app-estrellas [(valor)]="nota" />
                  </div>
                  <div class="flex flex-col gap-2">
                    <label hlmLabel for="comentario">Comentario (opcional)</label>
                    <textarea id="comentario" name="comentario" maxlength="300" rows="3" [(ngModel)]="comentario"
                              class="rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm"></textarea>
                    <small class="self-end text-muted-foreground">{{ comentario.length }}/300</small>
                  </div>
                  <button hlmBtn type="submit" [disabled]="guardando()">
                    {{ guardando() ? 'Guardando…' : '⭐ Agregar a favoritos' }}
                  </button>
                </form>
              }
            </div>
          </section>
        </div>
      </div>
    }
  `,
})
export class Detalle {
  private readonly pokemonService = inject(PokemonService);
  private readonly favoritos = inject(FavoritosService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly pdf = inject(PdfService);

  /** Parámetro :id de la ruta (llega como input por withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly id$ = toObservable(this.id);

  protected readonly estado = toSignal(
    this.id$.pipe(
      switchMap((id) =>
        this.pokemonService.detalle(id).pipe(
          map((pokemon): EstadoDetalle => ({ cargando: false, error: null, pokemon })),
          catchError((e: Error) => of<EstadoDetalle>({ cargando: false, error: e.message, pokemon: null })),
          startWith<EstadoDetalle>({ cargando: true, error: null, pokemon: null }),
        ),
      ),
    ),
    { initialValue: { cargando: true, error: null, pokemon: null } },
  );

  protected readonly descripcion = toSignal(
    this.id$.pipe(switchMap((id) => this.pokemonService.descripcion(Number(id)).pipe(startWith('')))),
    { initialValue: '' },
  );

  protected readonly esFavorito = toSignal(
    this.id$.pipe(switchMap((id) => this.favoritos.esFavorito(Number(id)))),
    { initialValue: false },
  );

  protected readonly color = computed(() => colorTipo(this.estado().pokemon?.tipos[0] ?? ''));
  protected readonly totalStats = computed(
    () => this.estado().pokemon?.estadisticas.reduce((s, e) => s + e.valor, 0) ?? 0,
  );
  protected readonly anterior = computed(() => (Number(this.id()) > 1 ? Number(this.id()) - 1 : TOTAL_POKEMON));
  protected readonly siguiente = computed(() => (Number(this.id()) < TOTAL_POKEMON ? Number(this.id()) + 1 : 1));

  // Campos del formulario de alta: binding bidireccional con [(ngModel)] y [(valor)]
  apodo = '';
  nota = 3;
  comentario = '';
  protected readonly guardando = signal(false);
  protected readonly generandoPdf = signal(false);

  async agregar(p: PokemonDetalle): Promise<void> {
    this.guardando.set(true);
    try {
      await this.favoritos.agregar({
        pokemonId: p.id,
        nombre: p.nombre,
        imagen: p.sprite,
        tipos: p.tipos,
        apodo: this.apodo.trim(),
        nota: this.nota,
        comentario: this.comentario.trim(),
      });
      this.notificaciones.exito(`${p.nombre} se agregó a tus favoritos.`);
      this.apodo = '';
      this.comentario = '';
      this.nota = 3;
    } catch (e) {
      this.notificaciones.error((e as Error).message || 'No se pudo guardar el favorito.');
    } finally {
      this.guardando.set(false);
    }
  }

  async descargarFicha(p: PokemonDetalle): Promise<void> {
    this.generandoPdf.set(true);
    try {
      await this.pdf.fichaPokemon(p, this.descripcion());
    } catch {
      this.notificaciones.error('No se pudo generar el PDF.');
    } finally {
      this.generandoPdf.set(false);
    }
  }
}
