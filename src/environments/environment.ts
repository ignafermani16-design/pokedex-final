/**
 * Configuración de la app.
 *
 * Los valores de `firebase` se copian desde la consola de Firebase:
 * Configuración del proyecto > General > Tus apps > App web > "Configuración del SDK".
 *
 * Estos datos NO son secretos: identifican el proyecto. La seguridad real la dan
 * Firebase Authentication y las reglas de Firestore (archivo firestore.rules).
 */
export const environment = {
  pokeApiUrl: 'https://pokeapi.co/api/v2',
  firebase: {
    apiKey: 'AIzaSyCLsH23z73wp7MgOB9Un04TIjW5mg18Cs0',
    authDomain: 'pokedex-final-fermani.firebaseapp.com',
    projectId: 'pokedex-final-fermani',
    storageBucket: 'pokedex-final-fermani.firebasestorage.app',
    messagingSenderId: '69784443445',
    appId: '1:69784443445:web:1b49b0f9ea211e78a8af7c',
  },
};
