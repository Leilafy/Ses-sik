import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useAuth } from '../../contexts/AuthContext';

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isLoading: authLoading } = useAuth();
  const location = useLocation();

  console.log('AppLayout State:', { user: !!user, role: user?.role, authLoading, path: location.pathname });

  // 1. If we have a user, show the content immediately.
  if (user) {
    if (user.role === 'Ekip Personeli' && location.pathname === '/' && !user.isTemporary) {
      return <Navigate to="/my-shift" replace />;
    }
    
    return (
      <div className="flex h-screen w-full overflow-hidden bg-[var(--background)]">
        <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
        <div className="flex-1 flex flex-col overflow-hidden relative">
          <Header setMobileOpen={setMobileOpen} />
          <main className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
            <div className="max-w-7xl mx-auto">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    );
  }

  // 2. Still checking auth? Show loading screen.
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--background)]">
        <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mb-4"></div>
        <p className="text-slate-500 font-medium">Sistem Yükleniyor...</p>
      </div>
    );
  }

  // 3. Not loading, and still no user? Go to login.
  return <Navigate to="/login" replace />;
}
