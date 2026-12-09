import { Timestamp } from 'firebase/firestore';

/**
 * Documento guardado en Firestore en: usuarios/{uid}/favoritos/{pokemonId}
 *
 * Se usa el número del Pokémon como id del documento para que no se pueda
 * guardar dos veces el mismo Pokémon.
 */
export interface Favorito {
  id: string;
  pokemonId: number;
  nombre: string;
  imagen: string;
  tipos: string[];
  apodo: string;
  nota: number; // 1 a 5
  comentario: string;
  creadoEn: Timestamp;
  actualizadoEn: Timestamp;
}

/** Datos que se envían al crear (el id y las fechas los pone el servicio). */
export type NuevoFavorito = Omit<Favorito, 'id' | 'creadoEn' | 'actualizadoEn'>;

/** Campos que el usuario puede editar. */
export type CambiosFavorito = Pick<Favorito, 'apodo' | 'nota' | 'comentario'>;
