import { Injectable, inject } from '@angular/core';
import { Firestore } from '@angular/fire/firestore';
import {
  CollectionReference,
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { collectionData } from 'rxfire/firestore';
import { Observable, map, of, shareReplay, switchMap } from 'rxjs';
import { CambiosFavorito, Favorito, NuevoFavorito } from '../models/favorito.model';
import { AuthService } from './auth.service';

/**
 * CRUD de favoritos en Cloud Firestore.
 *
 * Estructura:  usuarios/{uid}/favoritos/{pokemonId}
 *  - Cada usuario tiene su propia subcolección: nadie ve los favoritos de otro
 *    (lo garantizan las reglas de firestore.rules, no solo la interfaz).
 */
@Injectable({ providedIn: 'root' })
export class FavoritosService {
  private readonly firestore = inject(Firestore);
  private readonly auth = inject(AuthService);

  /**
   * READ en tiempo real: collectionData abre un listener de Firestore (onSnapshot),
   * así que cada alta/baja/modificación se refleja sola en la pantalla, sin recargar.
   * switchMap: si cambia el usuario (login/logout), se cierra el listener anterior.
   */
  readonly favoritos$: Observable<Favorito[]> = this.auth.usuario$.pipe(
    switchMap((usuario) =>
      usuario
        ? (collectionData(query(this.coleccion(usuario.uid), orderBy('creadoEn', 'desc')), {
            idField: 'id',
          }) as Observable<Favorito[]>)
        : of([]),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  esFavorito(pokemonId: number): Observable<boolean> {
    return this.favoritos$.pipe(map((lista) => lista.some((f) => f.pokemonId === pokemonId)));
  }

  /** CREATE. El id del documento es el número del Pokémon: evita duplicados. */
  async agregar(nuevo: NuevoFavorito): Promise<void> {
    const ref = doc(this.coleccion(this.uid()), String(nuevo.pokemonId));
    if ((await getDoc(ref)).exists()) {
      throw new Error(`${this.capitalizar(nuevo.nombre)} ya está en tus favoritos.`);
    }
    const ahora = Timestamp.now();
    await setDoc(ref, { ...nuevo, creadoEn: ahora, actualizadoEn: ahora });
  }

  /** UPDATE: solo los campos editables + fecha de modificación. */
  async actualizar(id: string, cambios: CambiosFavorito): Promise<void> {
    await updateDoc(doc(this.coleccion(this.uid()), id), {
      ...cambios,
      actualizadoEn: Timestamp.now(),
    });
  }

  /** DELETE físico del documento. */
  async eliminar(id: string): Promise<void> {
    await deleteDoc(doc(this.coleccion(this.uid()), id));
  }

  // ----------------------------------------------------------------------------------

  private coleccion(uid: string): CollectionReference {
    return collection(this.firestore, 'usuarios', uid, 'favoritos');
  }

  private uid(): string {
    const usuario = this.auth.usuario();
    if (!usuario) throw new Error('Tenés que iniciar sesión.');
    return usuario.uid;
  }

  private capitalizar(texto: string): string {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
}
