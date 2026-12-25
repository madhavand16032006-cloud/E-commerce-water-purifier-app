import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, ensureMobileUserProfile } from './firebase';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

let nativeGoogleConfigured = false;

function getWebClientId(): string {
  return (
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
    (firebaseConfig as { oAuthClientId?: string }).oAuthClientId?.trim() ||
    ''
  );
}

function ensureNativeGoogleConfigured(): string {
  const webClientId = getWebClientId();
  if (!webClientId) {
    throw new Error('Google Web Client ID is missing in firebase-applet-config.json.');
  }
  if (!nativeGoogleConfigured) {
    GoogleSignin.configure({
      webClientId,
      scopes: ['openid', 'email', 'profile'],
      offlineAccess: false,
    });
    nativeGoogleConfigured = true;
  }
  return webClientId;
}

async function generateHexToken(byteCount = 16): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(byteCount);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getGoogleRedirectUri(): string {
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
  if (androidClientId && androidClientId.endsWith('.apps.googleusercontent.com')) {
    const reversedId = androidClientId.replace('.apps.googleusercontent.com', '');
    return `com.googleusercontent.apps.${reversedId}:/oauth2redirect/google`;
  }
  return 'aquapure://oauth2redirect';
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
  await cred.user.getIdToken(true).catch(() => undefined);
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
 * Real Google Sign-In for Android APK (never opens the Vercel Admin Panel):
 * 1) Primary: Native Android Google Account Picker via @react-native-google-signin/google-signin
 *    using the Firebase Web Client ID -> exchanges idToken directly with Firebase Auth.
 * 2) Optional: If EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID is explicitly provided at build time,
 *    uses direct Google OAuth 2.0 Authorization Code + PKCE against accounts.google.com.
 */
export async function signInWithGoogleMobile(
  preferredRole: 'customer' | 'dealer' = 'customer'
): Promise<GoogleSignInResult> {
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();

  // Optional direct OAuth 2.0 Authorization Code + PKCE to accounts.google.com (no Vercel redirect)
  if (androidClientId && androidClientId.endsWith('.apps.googleusercontent.com')) {
    const state = await generateHexToken(16);
    const redirectUri = getGoogleRedirectUri();
    const request = new AuthSession.AuthRequest({
      clientId: androidClientId,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      scopes: ['openid', 'email', 'profile'],
      usePKCE: true,
      state,
      extraParams: { prompt: 'select_account' },
    });

    await request.makeAuthUrlAsync({
      authorizationEndpoint: GOOGLE_AUTH_ENDPOINT,
    });

    const result = await request.promptAsync({
      authorizationEndpoint: GOOGLE_AUTH_ENDPOINT,
    });

    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { cancelled: true };
    }
    if (result.type !== 'success' || !result.params?.code) {
      const errMsg = result.type === 'error' ? result.error?.message || result.params?.error : '';
      throw new Error(errMsg || 'Google sign-in did not return an authorization code.');
    }
    if (result.params.state && result.params.state !== state) {
      throw new Error('Security state mismatch during Google sign-in.');
    }

    const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: androidClientId,
        code: result.params.code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code_verifier: request.codeVerifier || '',
      }).toString(),
    });

    const tokenData = (await tokenRes.json().catch(() => ({}))) as {
      id_token?: string;
      error_description?: string;
      error?: string;
    };

    if (!tokenRes.ok || !tokenData.id_token) {
      throw new Error(
        tokenData.error_description || tokenData.error || 'Failed to exchange Google auth code.'
      );
    }

    return exchangeIdTokenAndSignIn(tokenData.id_token, preferredRole);
  }

  // Primary: Native Android Google Sign-In bottom sheet (no browser, no Vercel URL)
  try {
    ensureNativeGoogleConfigured();
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    const response = await GoogleSignin.signIn();

    if (!isSuccessResponse(response)) {
      return { cancelled: true };
    }

    const idToken = response.data?.idToken;
    if (!idToken) {
      throw new Error(
        'Google did not return an ID token. Check that your Web Client ID and Android SHA-1 fingerprint are configured in Firebase Console.'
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
      if (String(err.code) === '10' || String(err.message || '').includes('DEVELOPER_ERROR')) {
        throw new Error(
          'Google Sign-In setup incomplete (DEVELOPER_ERROR): add Android package "com.aquapure.commerce" and this APK\'s SHA-1 fingerprint (shown in GitHub Release notes) in Firebase Console -> Project Settings.'
        );
      }
    }
    const raw = err instanceof Error ? err.message : String(err || 'Google Sign-In failed.');
    if (raw.includes('DEVELOPER_ERROR') || raw.includes('ApiException: 10')) {
      throw new Error(
        'Google Sign-In setup incomplete (SHA-1 not registered): add Android package "com.aquapure.commerce" and this APK\'s SHA-1 fingerprint (shown in GitHub Release notes) in Firebase Console -> Project Settings.'
      );
    }
    throw new Error(raw);
  }
}
