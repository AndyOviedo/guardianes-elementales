import { firebaseConfig } from './firebase.config';

/** Solo para pruebas en local: VITE_EMULADOR=1 usa los emuladores en vez de un proyecto real. */
export const emulator = import.meta.env.DEV && !!import.meta.env.VITE_EMULADOR;
export const configured = emulator || !!(firebaseConfig.apiKey && firebaseConfig.projectId);
export type { Cloud } from './firebase-sdk';
