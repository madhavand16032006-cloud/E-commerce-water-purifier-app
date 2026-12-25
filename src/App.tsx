import React, { useState } from 'react';
import { Droplets, LogOut, ShieldCheck } from 'lucide-react';
import { AndroidApkPreview } from './components/AndroidApkPreview';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileGoogleBridge } from './components/MobileGoogleBridge';
import { AppProvider, useApp } from './context/AppContext';
import { AdminDashboard } from './pages/admin/AdminDashboard';

const AdminShell: React.FC = () => {
  const { firebaseUser, isAdmin, logout, toast } = useApp();
  const [androidPreviewOpen, setAndroidPreviewOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'android';
  });

  if (androidPreviewOpen) {
    return (
      <AndroidApkPreview
        onClose={() => {
          setAndroidPreviewOpen(false);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('preview');
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {firebaseUser && isAdmin && (
        <header className="sticky top-0 z-30 h-14 bg-[#071529] border-b border-white/10 text-white px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#0066E6] flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4 text-white" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight truncate">AquaPure Admin</span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  Verified
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-300 truncate max-w-[240px]">
              {firebaseUser.email}
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>
      )}

      <main className="flex-1">
        <AdminDashboard />
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 left-5 sm:left-auto sm:max-w-sm z-50 px-4 py-3 rounded-xl text-xs font-medium shadow-lg border ${
            toast.type === 'error'
              ? 'bg-red-950 text-white border-red-800'
              : toast.type === 'success'
              ? 'bg-[#0B2559] text-white border-[#0066E6]'
              : 'bg-white text-slate-900 border-slate-300'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default function App() {
  const isMobileGoogleBridge =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mobileAuth') === 'google';

  if (isMobileGoogleBridge) {
    return (
      <ErrorBoundary>
        <MobileGoogleBridge />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AppProvider>
        <AdminShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
