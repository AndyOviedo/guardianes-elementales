import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, EmailAuthProvider, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, getAuth, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, runTransaction, serverTimestamp } from 'firebase/firestore/lite';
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
  unavailable: 'No hay conexión. Inténtalo de nuevo.',
  'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
  'auth/popup-closed-by-user': 'Se cerró la ventana de Google antes de terminar.',
  'auth/cancelled-popup-request': 'Se cerró la ventana de Google antes de terminar.',
  'auth/user-mismatch': 'Esa no es la cuenta con la que entraste. Elige la misma.',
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
      if (snap.exists()) return (({ rev, data }) => ({ rev, data }))(snap.data() as Remote);
      // Sin partida puede que la cuenta se borrara en otro equipo. Entonces esto falla y cierra la sesión, en vez de volver a subirla.
      await auth.currentUser?.reload();
      return null;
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
    /** Con qué se confirma quién es antes de borrar la cuenta. */
    method: (): 'google' | 'password' => (auth.currentUser?.providerData.some((p) => p.providerId === 'google.com') ? 'google' : 'password'),
    /** Firebase exige haber entrado hace poco para borrar la cuenta. */
    confirm: async (password?: string) => {
      const user = auth.currentUser!;
      if (password === undefined) await reauthenticateWithPopup(user, new GoogleAuthProvider());
      else await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password));
    },
    /** Primero la partida: sin la cuenta ya no habría permiso para borrarla. */
    erase: async () => {
      const user = auth.currentUser!;
      await deleteDoc(place(user.uid));
      await deleteUser(user);
    },
  };
}
export type Cloud = ReturnType<typeof connect>;
