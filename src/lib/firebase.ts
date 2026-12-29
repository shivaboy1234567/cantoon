import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpWithEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const trimmedName = name.trim();
  if (trimmedName) {
    await updateProfile(cred.user, { displayName: trimmedName });
  }
  return cred;
}

export async function resetPasswordWithEmail(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export const logOut = () => signOut(auth);

export function formatAuthError(err: unknown): { message: string; isProviderDisabled?: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return { message: 'Please enter a valid email address.' };
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return { message: 'Email or password does not match. Please double-check and try again.' };
    case 'auth/email-already-in-use':
      return { message: 'An account with this email already exists. Try signing in instead.' };
    case 'auth/weak-password':
      return { message: 'Choose a password with at least 6 characters.' };
    case 'auth/too-many-requests':
      return { message: 'Too many attempts. Wait a moment and try again.' };
    case 'auth/network-request-failed':
      return { message: 'Network error. Check your connection and try again.' };
    case 'auth/operation-not-allowed':
      return {
        message:
          'Email & password sign-in is not turned on yet for this project. Enable it in Firebase Console → Authentication → Sign-in method, or continue locally for now.',
        isProviderDisabled: true,
      };
    default:
      return { message: 'Could not complete sign-in right now. You can continue locally and try again later.' };
  }
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
