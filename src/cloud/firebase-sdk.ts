import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, runTransaction, serverTimestamp } from 'firebase/firestore/lite';
import type { Backend, Remote, User } from '../core/cloud';
import { emulator } from './firebase';
import { firebaseConfig } from './firebase.config';

const MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Ese correo no es válido.',
  'auth/missing-email': 'Escribe tu correo.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/invalid-credential': 'El correo o la contraseña no coinciden.',
  'auth/user-not-found': 'El correo o la contraseña no coinciden.',
  'auth/wrong-password': 'El correo o la contraseña no coinciden.',
  'auth/email-already-in-use': 'Ya hay una cuenta con ese correo. Pulsa Entrar, o continúa con Google si la creaste así.',
  'auth/weak-password': 'La contraseña necesita al menos 6 caracteres.',
  'auth/password-does-not-meet-requirements': 'La contraseña no cumple los requisitos de seguridad.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/network-request-failed': 'No hay conexión. Inténtalo de nuevo.',
  'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
  'auth/popup-closed-by-user': 'Se cerró la ventana de Google antes de terminar.',
  'auth/cancelled-popup-request': 'Se cerró la ventana de Google antes de terminar.',
  'auth/user-disabled': 'Esta cuenta está desactivada.',
  'auth/operation-not-allowed': 'Esta forma de entrar no está activada en Firebase.',
  'auth/unauthorized-domain': 'Falta autorizar esta dirección en Firebase (Authentication, Configuración, Dominios autorizados).',
};
export const explain = (e: unknown): string => {
  const code = String((e as { code?: unknown })?.code ?? '');
  return MESSAGES[code] ?? `No se pudo completar${code ? ` (${code})` : ''}. Inténtalo de nuevo.`;
};

export function connect() {
  const app = initializeApp(emulator ? { apiKey: 'demo', projectId: 'demo-guardianes', authDomain: 'localhost' } : firebaseConfig);
  const auth = getAuth(app);
  auth.languageCode = 'es';
  const db = getFirestore(app);
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  const place = (uid: string) => doc(db, 'partidas', uid);
  const backend: Backend = {
    read: async (uid) => {
      const snap = await getDoc(place(uid));
      return snap.exists() ? (({ rev, data }) => ({ rev, data }))(snap.data() as Remote) : null;
    },
    write: (uid, data, expected) => runTransaction(db, async (t) => {
      const snap = await t.get(place(uid));
      if ((snap.exists() ? (snap.data() as Remote).rev : 0) !== expected) return null;
      const next = { rev: expected + 1, data };
      t.set(place(uid), { ...next, fecha: serverTimestamp() });
      return next;
    }),
  };
  return {
    backend,
    onUser: (fn: (u: User | null) => void) => onAuthStateChanged(auth, (u) => fn(u && { uid: u.uid, email: u.email ?? '' })),
    signIn: async (email: string, password: string) => { await signInWithEmailAndPassword(auth, email, password); },
    signUp: async (email: string, password: string) => {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      // La cuenta ya sirve aunque este correo no salga.
      sendEmailVerification(user).catch(() => {});
    },
    google: async () => { await signInWithPopup(auth, new GoogleAuthProvider()); },
    reset: (email: string) => sendPasswordResetEmail(auth, email),
    signOut: () => signOut(auth),
  };
}
export type Cloud = ReturnType<typeof connect>;
