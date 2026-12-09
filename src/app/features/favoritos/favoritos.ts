import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { firstValueFrom } from 'rxjs';
import { CambiosFavorito, Favorito } from '../../core/models/favorito.model';
import { AuthService } from '../../core/services/auth.service';
import { FavoritosService } from '../../core/services/favoritos.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { PdfService } from '../../core/services/pdf.service';
import { PokemonService } from '../../core/services/pokemon.service';
import { Estrellas } from '../../shared/estrellas';
import { TipoBadge } from '../../shared/tipo-badge';

type OrdenFavoritos = 'recientes' | 'nota' | 'nombre' | 'numero';

/** Panel CRUD de favoritos (Alta, Baja, Modificación y Consulta) sobre Cloud Firestore. */
@Component({
  selector: 'app-favoritos',
  imports: [
    DatePipe, DecimalPipe, FormsModule, RouterLink,
    HlmBadge, HlmButton, HlmCardImports, HlmInput, HlmLabel, Estrellas, TipoBadge,
  ],
  template: `
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold">Mis favoritos</h1>
        <p class="text-sm text-muted-foreground">Guardados en Cloud Firestore · se sincronizan en tiempo real.</p>
      </div>
      <button hlmBtn (click)="exportarPdf()" [disabled]="!lista()?.length || generandoPdf()">
        {{ generandoPdf() ? 'Generando…' : '📄 Exportar reporte PDF' }}
      </button>
    </div>

    <!-- Resumen -->
    @if (lista()?.length) {
      <div class="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div hlmCard size="sm" class="px-4"><span class="text-xs text-muted-foreground">Total</span><b class="text-2xl">{{ lista()!.length }}</b></div>
        <div hlmCard size="sm" class="px-4"><span class="text-xs text-muted-foreground">Nota promedio</span><b class="text-2xl">{{ promedio() | number: '1.1-1' }} ★</b></div>
        <div hlmCard size="sm" class="col-span-2 px-4 sm:col-span-1">
          <span class="text-xs text-muted-foreground">Tipo más frecuente</span>
          @if (tipoFrecuente(); as t) { <app-tipo-badge [tipo]="t" /> }
        </div>
      </div>
    }

    <!-- Alta rápida (CREATE) + búsqueda dentro de favoritos -->
    <div class="mb-6 grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-2">
      <form class="flex flex-col gap-2" (ngSubmit)="altaRapida()">
        <label hlmLabel for="alta">Agregar por nombre o número</label>
        <div class="flex gap-2">
          <input hlmInput id="alta" name="alta" [(ngModel)]="textoAlta" placeholder="Ej: charizard o 6" autocomplete="off" />
          <button hlmBtn type="submit" [disabled]="!textoAlta.trim() || agregando()">
            {{ agregando() ? '…' : 'Agregar' }}
          </button>
        </div>
      </form>
      <div class="grid grid-cols-[1fr_auto] gap-2">
        <div class="flex flex-col gap-2">
          <label hlmLabel for="buscar">Buscar en mis favoritos</label>
          <input hlmInput id="buscar" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" placeholder="Nombre o apodo" />
        </div>
        <div class="flex flex-col gap-2">
          <label hlmLabel for="orden">Orden</label>
          <select id="orden" [ngModel]="orden()" (ngModelChange)="orden.set($event)"
                  class="h-9 rounded-md border border-input bg-transparent px-2 text-sm">
            <option value="recientes">Recientes</option>
            <option value="nota">Mejor nota</option>
            <option value="nombre">Nombre</option>
            <option value="numero">Número</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Listado (READ) -->
    @if (lista() === undefined) {
      <div class="grid gap-4 md:grid-cols-2">
        @for (i of [1, 2, 3, 4]; track i) { <div class="h-40 animate-pulse rounded-xl bg-muted"></div> }
      </div>
    } @else if (lista()!.length === 0) {
      <div class="rounded-xl border p-10 text-center">
        <p class="mb-3 text-muted-foreground">Todavía no guardaste ningún Pokémon.</p>
        <a hlmBtn routerLink="/pokedex">Ir al buscador</a>
      </div>
    } @else if (visibles().length === 0) {
      <p class="rounded-xl border p-6 text-center text-muted-foreground">Ningún favorito coincide con "{{ busqueda() }}".</p>
    } @else {
      <div class="grid gap-4 md:grid-cols-2">
        @for (f of visibles(); track f.id) {
          <article hlmCard class="px-4">
            <div class="flex gap-4">
              <a [routerLink]="['/pokemon', f.pokemonId]" class="shrink-0">
                <img [src]="f.imagen" [alt]="f.nombre" class="size-24 rounded-lg bg-muted object-contain" />
              </a>
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="font-semibold capitalize">{{ f.nombre }}</h2>
                  <span class="text-xs text-muted-foreground">#{{ f.pokemonId }}</span>
                  @for (t of f.tipos; track t) { <app-tipo-badge [tipo]="t" /> }
                </div>

                @if (editandoId() === f.id) {
                  <!-- Modo edición (UPDATE): borrador con binding bidireccional -->
                  <form class="mt-2 flex flex-col gap-3" (ngSubmit)="guardarEdicion(f)">
                    <input hlmInput name="apodo" maxlength="40" [(ngModel)]="borrador.apodo" placeholder="Apodo" />
                    <app-estrellas [(valor)]="borrador.nota" />
                    <textarea name="comentario" maxlength="300" rows="2" [(ngModel)]="borrador.comentario" placeholder="Comentario"
                              class="rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm"></textarea>
                    <div class="flex gap-2">
                      <button hlmBtn size="sm" type="submit" [disabled]="guardando()">Guardar</button>
                      <button hlmBtn size="sm" variant="ghost" type="button" (click)="cancelarEdicion()">Cancelar</button>
                    </div>
                  </form>
                } @else {
                  @if (f.apodo) { <span hlmBadge variant="secondary">"{{ f.apodo }}"</span> }
                  <app-estrellas [valor]="f.nota" [soloLectura]="true" />
                  @if (f.comentario) { <p class="text-sm text-muted-foreground">{{ f.comentario }}</p> }
                  <p class="text-xs text-muted-foreground">
                    Agregado el {{ f.creadoEn.toDate() | date: 'dd/MM/yyyy HH:mm' }}
                    @if (f.actualizadoEn.toMillis() !== f.creadoEn.toMillis()) {
                      · editado el {{ f.actualizadoEn.toDate() | date: 'dd/MM/yyyy HH:mm' }}
                    }
                  </p>
                  <div class="mt-auto flex gap-2 pt-2">
                    <button hlmBtn size="sm" variant="outline" (click)="editar(f)">✏️ Editar</button>
                    <button hlmBtn size="sm" variant="destructive" (click)="eliminar(f)">🗑️ Eliminar</button>
                  </div>
                }
              </div>
            </div>
          </article>
        }
      </div>
    }
  `,
})
export class Favoritos {
  private readonly favoritosService = inject(FavoritosService);
  private readonly pokemonService = inject(PokemonService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly pdf = inject(PdfService);
  private readonly auth = inject(AuthService);

  /** undefined = cargando; luego la lista se actualiza sola con cada cambio en Firestore. */
  protected readonly lista = toSignal(this.favoritosService.favoritos$);

  protected readonly busqueda = signal('');
  protected readonly orden = signal<OrdenFavoritos>('recientes');

  protected readonly visibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const filtrados = (this.lista() ?? []).filter(
      (f) => !texto || f.nombre.includes(texto) || f.apodo.toLowerCase().includes(texto),
    );
    const orden = this.orden();
    return [...filtrados].sort((a, b) => {
      if (orden === 'nota') return b.nota - a.nota;
      if (orden === 'nombre') return a.nombre.localeCompare(b.nombre);
      if (orden === 'numero') return a.pokemonId - b.pokemonId;
      return b.creadoEn.toMillis() - a.creadoEn.toMillis();
    });
  });

  protected readonly promedio = computed(() => {
    const l = this.lista() ?? [];
    return l.length ? l.reduce((s, f) => s + f.nota, 0) / l.length : 0;
  });

  protected readonly tipoFrecuente = computed(() => {
    const conteo = new Map<string, number>();
    for (const f of this.lista() ?? []) for (const t of f.tipos) conteo.set(t, (conteo.get(t) ?? 0) + 1);
    return [...conteo.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  });

  // --- CREATE (alta rápida) -----------------------------------------------------------
  textoAlta = '';
  protected readonly agregando = signal(false);

  async altaRapida(): Promise<void> {
    const texto = this.textoAlta.trim().toLowerCase().replace(/^#/, '');
    if (!texto) return;
    this.agregando.set(true);
    try {
      const p = await firstValueFrom(this.pokemonService.detalle(texto));
      await this.favoritosService.agregar({
        pokemonId: p.id, nombre: p.nombre, imagen: p.sprite, tipos: p.tipos,
        apodo: '', nota: 3, comentario: '',
      });
      this.notificaciones.exito(`${p.nombre} se agregó a tus favoritos.`);
      this.textoAlta = '';
    } catch (e) {
      this.notificaciones.error((e as Error).message || 'No se pudo agregar.');
    } finally {
      this.agregando.set(false);
    }
  }

  // --- UPDATE -----------------------------------------------------------------------------
  protected readonly editandoId = signal<string | null>(null);
  protected readonly guardando = signal(false);
  borrador: CambiosFavorito = { apodo: '', nota: 3, comentario: '' };

  editar(f: Favorito): void {
    // Se edita una copia: si el usuario cancela, el original no cambia.
    this.borrador = { apodo: f.apodo, nota: f.nota, comentario: f.comentario };
    this.editandoId.set(f.id);
  }

  cancelarEdicion(): void {
    this.editandoId.set(null);
  }

  async guardarEdicion(f: Favorito): Promise<void> {
    this.guardando.set(true);
    try {
      await this.favoritosService.actualizar(f.id, {
        apodo: this.borrador.apodo.trim(),
        nota: this.borrador.nota,
        comentario: this.borrador.comentario.trim(),
      });
      this.notificaciones.exito('Cambios guardados.');
      this.editandoId.set(null);
    } catch {
      this.notificaciones.error('No se pudieron guardar los cambios.');
    } finally {
      this.guardando.set(false);
    }
  }

  // --- DELETE -----------------------------------------------------------------------------
  async eliminar(f: Favorito): Promise<void> {
    if (!confirm(`¿Eliminar a ${f.nombre} de tus favoritos?`)) return;
    try {
      await this.favoritosService.eliminar(f.id);
      this.notificaciones.info(`${f.nombre} se eliminó de tus favoritos.`);
    } catch {
      this.notificaciones.error('No se pudo eliminar.');
    }
  }

  // --- Funcionalidad extra: reporte PDF ------------------------------------------------
  protected readonly generandoPdf = signal(false);

  async exportarPdf(): Promise<void> {
    this.generandoPdf.set(true);
    try {
      const usuario = this.auth.usuario();
      await this.pdf.reporteFavoritos(this.visibles(), usuario?.displayName || usuario?.email || '');
      this.notificaciones.exito('Reporte PDF generado.');
    } catch {
      this.notificaciones.error('No se pudo generar el PDF.');
    } finally {
      this.generandoPdf.set(false);
    }
  }
}
