import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import {
  catchError,
  debounceTime,
  forkJoin,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import {
  GENERACIONES,
  PokemonDetalle,
  PokemonResumen,
  TIPOS,
} from '../../core/models/pokemon.model';
import { AuthService } from '../../core/services/auth.service';
import { PokemonService } from '../../core/services/pokemon.service';
import { TipoBadge } from '../../shared/tipo-badge';

type Orden = 'id-asc' | 'id-desc' | 'nombre-asc' | 'nombre-desc';

interface Filtros {
  nombre: string;
  tipo: string;
  generacion: string;
  orden: Orden;
}

const FILTROS_INICIALES: Filtros = { nombre: '', tipo: '', generacion: '', orden: 'id-asc' };
const POR_PAGINA = 24;

/**
 * Guarda los filtros y la página fuera del componente: al ir al detalle y volver,
 * el buscador queda como estaba (el componente se destruye, este servicio no).
 */
@Injectable({ providedIn: 'root' })
export class EstadoBuscador {
  filtros: Filtros = { ...FILTROS_INICIALES };
  pagina = 1;
}

interface EstadoCarga {
  cargando: boolean;
  error: string | null;
  datos: PokemonResumen[];
}

interface EstadoTipo {
  cargando: boolean;
  error: string | null;
  ids: Set<number> | null;
}

@Component({
  selector: 'app-buscador',
  imports: [ReactiveFormsModule, RouterLink, HlmButton, HlmCardImports, HlmInput, HlmLabel, TipoBadge],
  template: `
    <h1 class="mb-1 text-2xl font-bold">Buscador de Pokémon</h1>
    <p class="mb-6 text-sm text-muted-foreground">
      Datos en tiempo real desde la PokeAPI. Filtrá por nombre o número, tipo y generación.
      @if (!auth.usuario()) {
        <a routerLink="/login" class="underline">Ingresá</a> para ver el detalle y guardar favoritos.
      }
    </p>

    <!-- Formulario dinámico de filtros (formulario reactivo) -->
    <form [formGroup]="form" class="mb-6 grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
      <div class="flex flex-col gap-2 lg:col-span-2">
        <label hlmLabel for="nombre">Nombre o número</label>
        <input hlmInput id="nombre" formControlName="nombre" placeholder="Ej: pikachu o 25" autocomplete="off" />
      </div>

      <div class="flex flex-col gap-2">
        <label hlmLabel for="tipo">Tipo</label>
        <select id="tipo" formControlName="tipo" class="h-9 rounded-md border border-input bg-transparent px-2 text-sm">
          <option value="">Todos</option>
          @for (t of tipos; track t.clave) {
            <option [value]="t.clave">{{ t.nombre }}</option>
          }
        </select>
      </div>

      <div class="flex flex-col gap-2">
        <label hlmLabel for="generacion">Generación</label>
        <select id="generacion" formControlName="generacion" class="h-9 rounded-md border border-input bg-transparent px-2 text-sm">
          <option value="">Todas</option>
          @for (g of generaciones; track g.numero) {
            <option [value]="g.numero">{{ g.nombre }}</option>
          }
        </select>
      </div>

      <div class="flex flex-col gap-2">
        <label hlmLabel for="orden">Ordenar por</label>
        <select id="orden" formControlName="orden" class="h-9 rounded-md border border-input bg-transparent px-2 text-sm">
          <option value="id-asc">Número ↑</option>
          <option value="id-desc">Número ↓</option>
          <option value="nombre-asc">Nombre A-Z</option>
          <option value="nombre-desc">Nombre Z-A</option>
        </select>
      </div>

      <div class="flex items-center justify-between gap-2 sm:col-span-2 lg:col-span-5">
        <span class="text-sm text-muted-foreground">
          @if (!estado().cargando && !estado().error) {
            {{ filtrados().length }} resultado{{ filtrados().length === 1 ? '' : 's' }}
          }
        </span>
        <button hlmBtn variant="outline" size="sm" type="button" (click)="limpiar()">Limpiar filtros</button>
      </div>
    </form>

    <!-- Estados: cargando / error / vacío / resultados -->
    @if (estado().cargando || cargandoTipo()) {
      <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        @for (i of esqueletos; track i) {
          <div class="h-48 animate-pulse rounded-xl bg-muted"></div>
        }
      </div>
    } @else if (estado().error || errorTipo()) {
      <div class="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center">
        <p class="mb-3 font-medium text-destructive">{{ estado().error || errorTipo() }}</p>
        <button hlmBtn variant="outline" (click)="reintentar()">Reintentar</button>
      </div>
    } @else if (filtrados().length === 0) {
      <p class="rounded-xl border p-6 text-center text-muted-foreground">
        No hay Pokémon que coincidan con los filtros.
      </p>
    } @else {
      <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        @for (p of paginaActual(); track p.id) {
          <a hlmCard [routerLink]="['/pokemon', p.id]"
             class="group items-center gap-2 py-3 text-center transition hover:-translate-y-0.5 hover:shadow-md">
            <img [src]="p.imagen" [alt]="p.nombre" loading="lazy" width="120" height="120"
                 class="size-28 object-contain transition group-hover:scale-105" />
            <span class="text-xs text-muted-foreground">#{{ p.id.toString().padStart(4, '0') }}</span>
            <span class="font-semibold capitalize">{{ p.nombre }}</span>
            <div class="flex min-h-5 flex-wrap justify-center gap-1">
              @for (t of detalles().get(p.id)?.tipos ?? []; track t) {
                <app-tipo-badge [tipo]="t" />
              }
            </div>
          </a>
        }
      </div>

      <!-- Paginación -->
      <div class="mt-6 flex items-center justify-center gap-3">
        <button hlmBtn variant="outline" size="sm" [disabled]="pagina() === 1" (click)="irAPagina(pagina() - 1)">
          ← Anterior
        </button>
        <span class="text-sm">Página {{ pagina() }} de {{ totalPaginas() }}</span>
        <button hlmBtn variant="outline" size="sm" [disabled]="pagina() === totalPaginas()" (click)="irAPagina(pagina() + 1)">
          Siguiente →
        </button>
      </div>
    }
  `,
})
export class Buscador {
  protected readonly auth = inject(AuthService);
  private readonly pokemonService = inject(PokemonService);
  private readonly estadoGuardado = inject(EstadoBuscador);

  protected readonly tipos = Object.entries(TIPOS).map(([clave, v]) => ({ clave, nombre: v.nombre }));
  protected readonly generaciones = GENERACIONES;
  protected readonly esqueletos = Array.from({ length: 12 }, (_, i) => i);

  readonly form = inject(NonNullableFormBuilder).group({ ...this.estadoGuardado.filtros });

  // --- 1) Listado completo desde la API (con reintento manual) -----------------------
  private readonly intento = signal(0);
  protected readonly estado = toSignal(
    toObservable(this.intento).pipe(
      switchMap(() =>
        this.pokemonService.listarTodos().pipe(
          map((datos): EstadoCarga => ({ cargando: false, error: null, datos })),
          catchError((e: Error) => of<EstadoCarga>({ cargando: false, error: e.message, datos: [] })),
          startWith<EstadoCarga>({ cargando: true, error: null, datos: [] }),
        ),
      ),
    ),
    { initialValue: { cargando: true, error: null, datos: [] } },
  );

  // --- 2) Valores del formulario como signal (con debounce para no filtrar en cada tecla) ---
  private readonly filtros = toSignal(
    this.form.valueChanges.pipe(
      map(() => this.form.getRawValue()),
      debounceTime(250),
      startWith(this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );

  // --- 3) Filtro por tipo: requiere otra petición a /type/{tipo} ---------------------
  // Se vuelve a pedir si cambia el tipo o si el usuario toca "Reintentar".
  private readonly consultaTipo = computed(
    () => ({ tipo: this.filtros().tipo, intento: this.intento() }),
    { equal: (a, b) => a.tipo === b.tipo && a.intento === b.intento },
  );
  private readonly resultadoTipo = toSignal(
    toObservable(this.consultaTipo).pipe(
      // switchMap cancela la petición anterior si el usuario cambia de tipo rápido.
      switchMap(({ tipo }) =>
        !tipo
          ? of<EstadoTipo>({ cargando: false, error: null, ids: null })
          : this.pokemonService.idsPorTipo(tipo).pipe(
              map((ids): EstadoTipo => ({ cargando: false, error: null, ids })),
              catchError((e: Error) => of<EstadoTipo>({ cargando: false, error: e.message, ids: null })),
              startWith<EstadoTipo>({ cargando: true, error: null, ids: null }),
            ),
      ),
    ),
    { initialValue: { cargando: false, error: null, ids: null } as EstadoTipo },
  );
  protected readonly cargandoTipo = computed(() => this.resultadoTipo().cargando);
  protected readonly errorTipo = computed(() => this.resultadoTipo().error);

  // --- 4) Filtrado y ordenamiento del lado del cliente --------------------------------
  protected readonly filtrados = computed(() => {
    const { nombre, generacion, orden } = this.filtros();
    const idsTipo = this.resultadoTipo().ids;
    const texto = nombre.trim().toLowerCase();
    const gen = GENERACIONES.find((g) => String(g.numero) === String(generacion));

    const lista = this.estado().datos.filter(
      (p) =>
        (!texto || p.nombre.includes(texto) || String(p.id) === texto.replace(/^#?0*/, '')) &&
        (!gen || (p.id >= gen.desde && p.id <= gen.hasta)) &&
        (!idsTipo || idsTipo.has(p.id)),
    );

    const comparadores: Record<Orden, (a: PokemonResumen, b: PokemonResumen) => number> = {
      'id-asc': (a, b) => a.id - b.id,
      'id-desc': (a, b) => b.id - a.id,
      'nombre-asc': (a, b) => a.nombre.localeCompare(b.nombre),
      'nombre-desc': (a, b) => b.nombre.localeCompare(a.nombre),
    };
    return [...lista].sort(comparadores[orden]);
  });

  // --- 5) Paginación -------------------------------------------------------------------
  protected readonly pagina = signal(this.estadoGuardado.pagina);
  protected readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.filtrados().length / POR_PAGINA)));
  protected readonly paginaActual = computed(() => {
    const inicio = (Math.min(this.pagina(), this.totalPaginas()) - 1) * POR_PAGINA;
    return this.filtrados().slice(inicio, inicio + POR_PAGINA);
  });

  // --- 6) Tipos de los Pokémon visibles: un detalle por tarjeta, en paralelo (forkJoin) ---
  protected readonly detalles = toSignal(
    toObservable(this.paginaActual).pipe(
      switchMap((pagina) =>
        pagina.length === 0
          ? of([] as (PokemonDetalle | null)[])
          : forkJoin(pagina.map((p) => this.pokemonService.detalle(p.id).pipe(catchError(() => of(null))))),
      ),
      map((lista) => new Map(lista.filter((d): d is PokemonDetalle => d !== null).map((d) => [d.id, d]))),
    ),
    { initialValue: new Map<number, PokemonDetalle>() },
  );

  constructor() {
    // Al cambiar cualquier filtro, volver a la página 1 y recordar los filtros.
    // takeUntilDestroyed() cancela la suscripción cuando el componente se destruye (evita fugas de memoria).
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.estadoGuardado.filtros = this.form.getRawValue();
      this.irAPagina(1);
    });
  }

  protected irAPagina(n: number): void {
    this.pagina.set(n);
    this.estadoGuardado.pagina = n;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected limpiar(): void {
    this.form.setValue({ ...FILTROS_INICIALES });
  }

  protected reintentar(): void {
    // Cambiar este signal dispara de nuevo las peticiones que fallaron.
    this.intento.update((n) => n + 1);
  }
}
