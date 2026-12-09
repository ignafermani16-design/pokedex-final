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
    apiKey: 'REEMPLAZAR',
    authDomain: 'REEMPLAZAR.firebaseapp.com',
    projectId: 'REEMPLAZAR',
    storageBucket: 'REEMPLAZAR.firebasestorage.app',
    messagingSenderId: 'REEMPLAZAR',
    appId: 'REEMPLAZAR',
  },
};
