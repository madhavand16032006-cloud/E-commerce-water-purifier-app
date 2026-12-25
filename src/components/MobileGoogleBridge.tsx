import React, { useEffect, useState } from 'react';
import { Droplets, Loader2, ShieldCheck } from 'lucide-react';
import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

const SAFE_DEEP_LINK = 'aquapure://oauth2redirect';

function buildReturnUrl(params: Record<string, string>): string {
  const hash = new URLSearchParams(params).toString();
  return `${SAFE_DEEP_LINK}#${hash}`;
}

export const MobileGoogleBridge: React.FC = () => {
  const [status, setStatus] = useState<'ready' | 'working' | 'redirecting' | 'error'>('ready');
  const [errorText, setErrorText] = useState('');
  const [returnHref, setReturnHref] = useState('');

  const stateParam = (() => {
    const raw = new URLSearchParams(window.location.search).get('state') || '';
    return /^[a-fA-F0-9]{16,128}$/.test(raw) ? raw : '';
  })();

  const finishWithCredential = async (cred: UserCredential) => {
    const googleCred = GoogleAuthProvider.credentialFromResult(cred);
    const idToken = googleCred?.idToken;
    if (!idToken) {
      throw new Error('Google did not return an ID token. Please try again.');
    }
    const target = buildReturnUrl({
      id_token: idToken,
      state: stateParam,
    });
    setReturnHref(target);
    setStatus('redirecting');
    await signOut(auth).catch(() => undefined);
    window.location.href = target;
  };

  useEffect(() => {
    if (!stateParam) {
      setStatus('error');
      setErrorText('Missing or invalid security state parameter. Open Google Sign-In from the AquaPure Android app.');
      return;
    }

    getRedirectResult(auth)
      .then((res) => {
        if (res) {
          setStatus('working');
          finishWithCredential(res).catch((err) => {
            setStatus('error');
            setErrorText(err instanceof Error ? err.message : 'Unable to finish Google Sign-In.');
          });
        }
      })
      .catch((err) => {
        setStatus('error');
        setErrorText(err instanceof Error ? err.message : 'Google Sign-In redirect failed.');
      });
  }, [stateParam]);

  const startGoogleSignIn = async () => {
    if (!stateParam) return;
    setErrorText('');
    setStatus('working');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await finishWithCredential(cred);
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: string }).code) : '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirErr) {
          setStatus('error');
          setErrorText(redirErr instanceof Error ? redirErr.message : 'Unable to start Google Sign-In.');
          return;
        }
      }
      if (code === 'auth/popup-closed-by-user') {
        setStatus('ready');
        return;
      }
      setStatus('error');
      setErrorText(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#071529] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden text-center">
        <div className="px-6 pt-7 pb-5 bg-[#0A1D37] text-white space-y-2">
          <div className="w-11 h-11 rounded-xl bg-[#0066E6] flex items-center justify-center mx-auto">
            <Droplets className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-lg font-bold tracking-tight">AquaPure Sign-In</h1>
          <p className="text-xs text-sky-200/85">Secure Google authentication for Android</p>
        </div>

        <div className="p-6 space-y-4">
          {status === 'working' && (
            <div className="py-4 space-y-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#0066E6] mx-auto" />
              <p className="text-sm font-semibold text-slate-800">Connecting with Google...</p>
            </div>
          )}

          {status === 'redirecting' && (
            <div className="py-3 space-y-3">
              <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-slate-900">Signed in! Returning to AquaPure...</p>
              {returnHref && (
                <a
                  href={returnHref}
                  className="inline-flex w-full items-center justify-center py-2.5 px-4 rounded-xl bg-[#0066E6] text-white text-sm font-semibold"
                >
                  Open AquaPure App
                </a>
              )}
            </div>
          )}

          {status === 'error' && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3 text-left">
              {errorText}
            </div>
          )}

          {(status === 'ready' || status === 'error') && stateParam && (
            <button
              type="button"
              onClick={startGoogleSignIn}
              className="w-full py-3 px-4 bg-white border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>Continue with Google</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
