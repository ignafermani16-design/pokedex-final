/** Elemento del listado general (/pokemon?limit=...). Solo trae nombre y URL; el id se extrae de la URL. */
export interface PokemonResumen {
  id: number;
  nombre: string;
  imagen: string;
}

export interface PokemonEstadistica {
  nombre: string;
  valor: number;
}

/** Detalle ya transformado desde la respuesta cruda de /pokemon/{id}. */
export interface PokemonDetalle {
  id: number;
  nombre: string;
  imagen: string;
  sprite: string;
  tipos: string[];
  alturaM: number;
  pesoKg: number;
  habilidades: string[];
  estadisticas: PokemonEstadistica[];
}

// --- Formas mínimas de las respuestas de la PokeAPI (solo los campos que usamos) ---

export interface ApiListaRespuesta {
  count: number;
  results: { name: string; url: string }[];
}

export interface ApiPokemonRespuesta {
  id: number;
  name: string;
  height: number; // decímetros
  weight: number; // hectogramos
  types: { slot: number; type: { name: string } }[];
  abilities: { ability: { name: string } }[];
  stats: { base_stat: number; stat: { name: string } }[];
  sprites: {
    front_default: string | null;
    other?: { 'official-artwork'?: { front_default: string | null } };
  };
}

export interface ApiTipoRespuesta {
  pokemon: { pokemon: { name: string; url: string } }[];
}

export interface ApiEspecieRespuesta {
  flavor_text_entries: { flavor_text: string; language: { name: string } }[];
}

/** Tipos de Pokémon con su nombre en español y un color para los badges. */
export const TIPOS: Record<string, { nombre: string; color: string }> = {
  normal: { nombre: 'Normal', color: '#A8A77A' },
  fire: { nombre: 'Fuego', color: '#EE8130' },
  water: { nombre: 'Agua', color: '#6390F0' },
  electric: { nombre: 'Eléctrico', color: '#F7D02C' },
  grass: { nombre: 'Planta', color: '#7AC74C' },
  ice: { nombre: 'Hielo', color: '#96D9D6' },
  fighting: { nombre: 'Lucha', color: '#C22E28' },
  poison: { nombre: 'Veneno', color: '#A33EA1' },
  ground: { nombre: 'Tierra', color: '#E2BF65' },
  flying: { nombre: 'Volador', color: '#A98FF3' },
  psychic: { nombre: 'Psíquico', color: '#F95587' },
  bug: { nombre: 'Bicho', color: '#A6B91A' },
  rock: { nombre: 'Roca', color: '#B6A136' },
  ghost: { nombre: 'Fantasma', color: '#735797' },
  dragon: { nombre: 'Dragón', color: '#6F35FC' },
  dark: { nombre: 'Siniestro', color: '#705746' },
  steel: { nombre: 'Acero', color: '#B7B7CE' },
  fairy: { nombre: 'Hada', color: '#D685AD' },
};

/** Rango de ids de cada generación (la PokeAPI no lo expone en /pokemon). */
export const GENERACIONES: { numero: number; nombre: string; desde: number; hasta: number }[] = [
  { numero: 1, nombre: 'I · Kanto', desde: 1, hasta: 151 },
  { numero: 2, nombre: 'II · Johto', desde: 152, hasta: 251 },
  { numero: 3, nombre: 'III · Hoenn', desde: 252, hasta: 386 },
  { numero: 4, nombre: 'IV · Sinnoh', desde: 387, hasta: 493 },
  { numero: 5, nombre: 'V · Teselia', desde: 494, hasta: 649 },
  { numero: 6, nombre: 'VI · Kalos', desde: 650, hasta: 721 },
  { numero: 7, nombre: 'VII · Alola', desde: 722, hasta: 809 },
  { numero: 8, nombre: 'VIII · Galar', desde: 810, hasta: 905 },
  { numero: 9, nombre: 'IX · Paldea', desde: 906, hasta: 1025 },
];

export const TOTAL_POKEMON = 1025;

export const NOMBRES_ESTADISTICAS: Record<string, string> = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  'special-attack': 'At. Esp.',
  'special-defense': 'Def. Esp.',
  speed: 'Velocidad',
};

export function nombreTipo(tipo: string): string {
  return TIPOS[tipo]?.nombre ?? tipo;
}

export function colorTipo(tipo: string): string {
  return TIPOS[tipo]?.color ?? '#888888';
}

export function urlArtwork(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

export function urlSprite(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}
