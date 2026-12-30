import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  signInWithRedirect,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Strict minimum scope required for creating, reading, updating, and deleting rows in Google Sheets
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
] as const;

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

// Access token is kept strictly in memory (never in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let redirectResultPromise: Promise<{
  user: User | null;
  accessToken: string | null;
  errorMessage: string | null;
}> | null = null;

function resolveRedirectOnce() {
  if (!redirectResultPromise) {
    redirectResultPromise = getRedirectResult(auth)
      .then((result) => {
        if (!result) {
          return { user: null, accessToken: null, errorMessage: null };
        }
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (!credential?.accessToken) {
          return {
            user: null,
            accessToken: null,
            errorMessage:
              'Could not obtain a Google Sheets access token. Please try signing in again.',
          };
        }
        cachedAccessToken = credential.accessToken;
        return {
          user: result.user,
          accessToken: credential.accessToken,
          errorMessage: null,
        };
      })
      .catch((error: unknown) => {
        console.error('Redirect sign-in error:', error);
        const code = (error as { code?: string })?.code;
        if (code === 'auth/web-storage-unsupported') {
          return {
            user: null,
            accessToken: null,
            errorMessage:
              'Browser storage is blocked. Please enable cookies/site data in Safari Settings and try again.',
          };
        }
        if (code === 'auth/unauthorized-domain') {
          return {
            user: null,
            accessToken: null,
            errorMessage:
              'This app domain is not authorized for Google Sign-In in Firebase Authentication settings.',
          };
        }
        return {
          user: null,
          accessToken: null,
          errorMessage:
            'Sign-in was cancelled or could not be completed. Please try again and grant Google Sheets permission.',
        };
      });
  }
  return redirectResultPromise;
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (errorMessage?: string | null) => void
) => {
  let isActive = true;
  let unsubscribe: (() => void) | null = null;

  resolveRedirectOnce().then(({ user: redirectUser, accessToken, errorMessage }) => {
    if (!isActive) return;

    if (redirectUser && accessToken) {
      cachedAccessToken = accessToken;
      onAuthSuccess?.(redirectUser, accessToken);
    } else if (errorMessage) {
      cachedAccessToken = null;
      onAuthFailure?.(errorMessage);
    }

    unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
      if (!isActive) return;
      if (user && cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else {
        cachedAccessToken = null;
        onAuthFailure?.(errorMessage);
      }
    });
  });

  return () => {
    isActive = false;
    unsubscribe?.();
  };
};

// Starts full-page redirect Google Sign-In (avoids popup blockers on iPhone Safari)
export const googleSignIn = async (): Promise<void> => {
  cachedAccessToken = null;
  await signInWithRedirect(auth, provider);
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  redirectResultPromise = null;
  await auth.signOut();
};
