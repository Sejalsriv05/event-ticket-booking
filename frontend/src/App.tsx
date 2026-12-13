import { useCallback, useState } from 'react';
import { AuthPage } from './components/AuthPage';
import { AppTab, Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { EventsDashboard } from './pages/EventsDashboard';
import { MyBookingsPage } from './pages/MyBookingsPage';

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

function AuthenticatedShell() {
  const { user, loading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('events');
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 3500);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        Loading your EventPulse session...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={logout}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm font-medium shadow-xl ${
              toast.type === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'events' ? (
          <EventsDashboard onNotify={notify} />
        ) : (
          <MyBookingsPage onNotify={notify} />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthenticatedShell />
    </AuthProvider>
  );
}
