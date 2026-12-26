import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, ensureMobileUserProfile } from './firebase';

let nativeGoogleConfigured = false;

function getWebClientId(): string {
  return firebaseConfig.oAuthClientId?.trim() || '';
}

function ensureNativeGoogleConfigured(): void {
  const webClientId = getWebClientId();
  if (!webClientId) {
    throw new Error(
      'Google Sign-In is not configured: the Firebase Web OAuth Client ID is missing from firebase-applet-config.json.'
    );
  }
  if (!nativeGoogleConfigured) {
    GoogleSignin.configure({
      webClientId,
      scopes: ['openid', 'email', 'profile'],
      offlineAccess: false,
    });
    nativeGoogleConfigured = true;
  }
}

export interface GoogleSignInResult {
  cancelled: boolean;
  email?: string;
  displayName?: string;
}

async function exchangeIdTokenAndSignIn(
  idToken: string,
  preferredRole: 'customer' | 'dealer'
): Promise<GoogleSignInResult> {
  const credential = GoogleAuthProvider.credential(idToken);
  const cred = await signInWithCredential(auth, credential);
  await ensureMobileUserProfile(cred.user, preferredRole, cred.user.displayName || undefined);
  return {
    cancelled: false,
    email: cred.user.email || undefined,
    displayName: cred.user.displayName || undefined,
  };
}

export async function signOutGoogleMobile(): Promise<void> {
  try {
    if (nativeGoogleConfigured) {
      await GoogleSignin.signOut();
    }
  } catch {
    // Ignore when user signed in with email/password or Google session already cleared
  }
}

/**
 * Native Android Google Sign-In. The Firebase Web OAuth Client ID is used by the
 * native SDK to return an ID token that Firebase Authentication can verify.
 */
export async function signInWithGoogleMobile(
  preferredRole: 'customer' | 'dealer' = 'customer'
): Promise<GoogleSignInResult> {
  try {
    ensureNativeGoogleConfigured();
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    const response = await GoogleSignin.signIn();

    if (!isSuccessResponse(response)) {
      return { cancelled: true };
    }

    const idToken = response.data.idToken;
    if (!idToken) {
      throw new Error(
        'Google did not return an ID token. Verify that the Firebase Web OAuth Client ID is configured and the Android package SHA-1 is registered in Firebase.'
      );
    }

    return await exchangeIdTokenAndSignIn(idToken, preferredRole);
  } catch (err) {
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        return { cancelled: true };
      }
      if (err.code === statusCodes.IN_PROGRESS) {
        throw new Error('Google Sign-In is already open. Please finish or cancel it first.');
      }
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play Services is unavailable or outdated on this device.');
      }
      if (
        String(err.code) === '10' ||
        String(err.message || '').includes('DEVELOPER_ERROR') ||
        String(err.message || '').includes('ApiException: 10')
      ) {
        throw new Error(
          'Invalid Google OAuth configuration (DEVELOPER_ERROR). Verify the Firebase Web OAuth Client ID, Android package com.aquapure.commerce, and this APK signing certificate SHA-1 and SHA-256 fingerprints in Firebase Console.'
        );
      }
    }

    const error = err as { code?: unknown; message?: unknown };
    const code = typeof error?.code === 'string' ? error.code : '';
    const raw = typeof error?.message === 'string' ? error.message : String(err || 'Google Sign-In failed.');

    if (code === 'auth/network-request-failed' || code === 'NETWORK_ERROR') {
      throw new Error('Network connection failed during Google Sign-In. Check your connection and try again.');
    }
    if (
      code === 'auth/invalid-api-key' ||
      code === 'auth/app-not-authorized' ||
      code === 'auth/invalid-oauth-client-id'
    ) {
      throw new Error(
        'Invalid Google OAuth configuration. Verify the Firebase Web OAuth Client ID and Android app configuration belong to this Firebase project.'
      );
    }
    if (code === 'auth/operation-not-allowed' || code === 'auth/invalid-credential') {
      throw new Error(
        'Firebase could not authenticate this Google account. Verify that Google is enabled in Firebase Authentication and that the configured Web OAuth Client ID belongs to this Firebase project.'
      );
    }
    if (code.startsWith('auth/')) {
      throw new Error(`Firebase Authentication failed (${code}). Please try Google Sign-In again.`);
    }
    if (raw.includes('DEVELOPER_ERROR') || raw.includes('ApiException: 10')) {
      throw new Error(
        'Invalid Google OAuth configuration (DEVELOPER_ERROR). Verify the Firebase Web OAuth Client ID, Android package com.aquapure.commerce, and this APK signing certificate SHA-1 and SHA-256 fingerprints in Firebase Console.'
      );
    }
    throw new Error(raw || 'Google Sign-In failed. Please try again.');
  }
}
