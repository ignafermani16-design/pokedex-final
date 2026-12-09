import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, retry, shareReplay, throwError, catchError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiEspecieRespuesta,
  ApiListaRespuesta,
  ApiPokemonRespuesta,
  ApiTipoRespuesta,
  NOMBRES_ESTADISTICAS,
  PokemonDetalle,
  PokemonResumen,
  TOTAL_POKEMON,
  urlArtwork,
  urlSprite,
} from '../models/pokemon.model';

/**
 * Acceso a la PokeAPI con HttpClient.
 * - Transforma las respuestas crudas de la API a nuestros modelos (map).
 * - Reintenta 2 veces ante fallas de red (retry).
 * - Cachea resultados con shareReplay para no repetir peticiones.
 */
@Injectable({ providedIn: 'root' })
export class PokemonService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.pokeApiUrl;

  private listado$?: Observable<PokemonResumen[]>;
  private readonly cacheDetalle = new Map<number, Observable<PokemonDetalle>>();
  private readonly cacheTipo = new Map<string, Observable<Set<number>>>();

  /** Lista completa (1025 Pokémon) en una sola petición. Se cachea para toda la sesión. */
  listarTodos(): Observable<PokemonResumen[]> {
    this.listado$ ??= this.http
      .get<ApiListaRespuesta>(`${this.api}/pokemon`, { params: { limit: TOTAL_POKEMON } })
      .pipe(
        retry({ count: 2, delay: 800 }),
        map((r) =>
          r.results.map((p) => {
            const id = this.idDesdeUrl(p.url);
            return { id, nombre: p.name, imagen: urlArtwork(id) };
          }),
        ),
        catchError((e) => {
          this.listado$ = undefined; // si falló, permitir reintentar
          return this.error(e);
        }),
        shareReplay(1),
      );
    return this.listado$;
  }

  /** Ids de todos los Pokémon de un tipo (para el filtro por tipo). */
  idsPorTipo(tipo: string): Observable<Set<number>> {
    let obs = this.cacheTipo.get(tipo);
    if (!obs) {
      obs = this.http.get<ApiTipoRespuesta>(`${this.api}/type/${tipo}`).pipe(
        retry({ count: 2, delay: 800 }),
        map((r) => new Set(r.pokemon.map((p) => this.idDesdeUrl(p.pokemon.url)))),
        catchError((e) => {
          this.cacheTipo.delete(tipo);
          return this.error(e);
        }),
        shareReplay(1),
      );
      this.cacheTipo.set(tipo, obs);
    }
    return obs;
  }

  /** Detalle de un Pokémon por id o nombre. */
  detalle(idONombre: number | string): Observable<PokemonDetalle> {
    const clave = String(idONombre).toLowerCase().trim();
    const id = Number(clave);
    const enCache = Number.isInteger(id) ? this.cacheDetalle.get(id) : undefined;
    if (enCache) return enCache;

    const obs = this.http.get<ApiPokemonRespuesta>(`${this.api}/pokemon/${clave}`).pipe(
      retry({ count: 1, delay: 500 }),
      map((p) => this.aDetalle(p)),
      catchError((e) => this.error(e)),
      shareReplay(1),
    );
    if (Number.isInteger(id)) this.cacheDetalle.set(id, obs);
    return obs;
  }

  /** Descripción de la Pokédex en español (si existe; si no, en inglés). */
  descripcion(id: number): Observable<string> {
    return this.http.get<ApiEspecieRespuesta>(`${this.api}/pokemon-species/${id}`).pipe(
      map((r) => {
        const entrada =
          r.flavor_text_entries.find((f) => f.language.name === 'es') ??
          r.flavor_text_entries.find((f) => f.language.name === 'en');
        return entrada ? entrada.flavor_text.replace(/[\n\f\r]/g, ' ') : '';
      }),
      catchError(() => [''] as string[]),
    );
  }

  // ----------------------------------------------------------------------------------

  private aDetalle(p: ApiPokemonRespuesta): PokemonDetalle {
    return {
      id: p.id,
      nombre: p.name,
      imagen: p.sprites.other?.['official-artwork']?.front_default ?? urlArtwork(p.id),
      sprite: p.sprites.front_default ?? urlSprite(p.id),
      tipos: [...p.types].sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
      alturaM: p.height / 10,
      pesoKg: p.weight / 10,
      habilidades: p.abilities.map((a) => a.ability.name.replace('-', ' ')),
      estadisticas: p.stats.map((s) => ({
        nombre: NOMBRES_ESTADISTICAS[s.stat.name] ?? s.stat.name,
        valor: s.base_stat,
      })),
    };
  }

  /** "https://pokeapi.co/api/v2/pokemon/25/" -> 25 */
  private idDesdeUrl(url: string): number {
    return Number(url.split('/').filter(Boolean).pop());
  }

  /** Convierte cualquier error HTTP en un Error con mensaje legible para mostrar en pantalla. */
  private error(e: HttpErrorResponse): Observable<never> {
    let mensaje = 'No se pudo conectar con la PokeAPI. Revisá tu conexión e intentá de nuevo.';
    if (e.status === 404) mensaje = 'No se encontró ese Pokémon.';
    else if (e.status >= 500) mensaje = 'La PokeAPI no está respondiendo en este momento. Probá en unos minutos.';
    return throwError(() => new Error(mensaje));
  }
}
