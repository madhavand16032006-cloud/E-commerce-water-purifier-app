import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { API_BASE_URL, auth, ensureMobileUserProfile } from './firebase';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const BRIDGE_REDIRECT_URI = 'aquapure://oauth2redirect';

function parseUrlParams(rawUrl: string): Record<string, string> {
  const params: Record<string, string> = {};
  const hashIndex = rawUrl.indexOf('#');
  const queryIndex = rawUrl.indexOf('?');

  const segments: string[] = [];
  if (queryIndex !== -1) {
    const end = hashIndex !== -1 && hashIndex > queryIndex ? hashIndex : rawUrl.length;
    segments.push(rawUrl.slice(queryIndex + 1, end));
  }
  if (hashIndex !== -1) {
    segments.push(rawUrl.slice(hashIndex + 1));
  }

  for (const segment of segments) {
    for (const pair of segment.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      if (eq === -1) continue;
      const k = decodeURIComponent(pair.slice(0, eq).replace(/\+/g, ' '));
      const v = decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
      params[k] = v;
    }
  }
  return params;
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
  return BRIDGE_REDIRECT_URI;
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

/**
 * Real Google Sign-In for Android APK (Expo SDK 52):
 * 1) If EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID is set, uses native Google OAuth 2.0
 *    Authorization Code + PKCE (S256) exchange via Chrome Custom Tabs.
 * 2) Otherwise, uses the hosted Firebase Auth bridge on API_BASE_URL/?mobileAuth=google
 *    (which uses the already-authorized Firebase Web OAuth client and returns id_token
 *    back to aquapure://oauth2redirect with CSRF state validation).
 */
export async function signInWithGoogleMobile(
  preferredRole: 'customer' | 'dealer' = 'customer'
): Promise<GoogleSignInResult> {
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
  const state = await generateHexToken(16);

  if (androidClientId && androidClientId.endsWith('.apps.googleusercontent.com')) {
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
      tokenEndpoint: GOOGLE_TOKEN_ENDPOINT,
    });

    const result = await request.promptAsync({
      authorizationEndpoint: GOOGLE_AUTH_ENDPOINT,
      tokenEndpoint: GOOGLE_TOKEN_ENDPOINT,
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

  // Hosted Firebase Web OAuth bridge (uses already-authorized Firebase Web Client ID)
  const bridgeUrl = `${API_BASE_URL.replace(/\/+$/, '')}/?mobileAuth=google&state=${encodeURIComponent(
    state
  )}&role=${encodeURIComponent(preferredRole)}`;

  const result = await WebBrowser.openAuthSessionAsync(bridgeUrl, BRIDGE_REDIRECT_URI);

  if (result.type === 'cancel' || result.type === 'dismiss') {
    return { cancelled: true };
  }

  if (result.type !== 'success' || !result.url) {
    throw new Error('Google sign-in did not return to the app. Please try again.');
  }

  const params = parseUrlParams(result.url);

  if (params.error) {
    throw new Error(params.error_description || params.error);
  }

  if (!params.state || params.state !== state) {
    throw new Error('Security state mismatch during Google sign-in. Please retry.');
  }

  if (!params.id_token) {
    throw new Error('Google Sign-In did not return a valid ID token.');
  }

  return exchangeIdTokenAndSignIn(params.id_token, preferredRole);
}
