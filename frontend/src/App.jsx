import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ScreeningPage from './pages/ScreeningPage';
import ReviewsQueuePage from './pages/ReviewsQueuePage';
import ReviewPage from './pages/ReviewPage';
import AuditPage from './pages/AuditPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AdminPage from './pages/AdminPage';
import { getCurrentUser } from './services/api';

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const token = localStorage.getItem('ssb_token');
      const saved = localStorage.getItem('ssb_officer');
      if (token && saved) return JSON.parse(saved);
    } catch {
      // Session parsing error fallback
    }
    return null;
  });

  const [authLoading, setAuthLoading] = useState(() => {
    try {
      return !!localStorage.getItem('ssb_token');
    } catch {
      return false;
    }
  });

  const [flaggedCount, setFlaggedCount] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Server-authoritative session verification on initial load / refresh
  useEffect(() => {
    const token = localStorage.getItem('ssb_token');
    if (token) {
      getCurrentUser()
        .then((freshUser) => {
          setUser(freshUser);
          localStorage.setItem('ssb_officer', JSON.stringify(freshUser));
        })
        .catch((err) => {
          console.warn('Session expired or invalid, clearing authentication:', err);
          setUser(null);
          localStorage.removeItem('ssb_token');
          localStorage.removeItem('ssb_officer');
        })
        .finally(() => {
          setAuthLoading(false);
        });
    } else {
      setUser(null);
      setAuthLoading(false);
    }
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface-subtle text-ink">
        <div className="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin mb-3" />
        <div className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Verifying SSB Personnel Credentials...
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen min-h-[100dvh] flex flex-col bg-bg text-ink font-sans w-full max-w-full overflow-x-hidden">
        <Header
          user={user}
          setUser={setUser}
          onFlaggedCountChange={setFlaggedCount}
          onToggleMobileNav={() => setMobileNavOpen((o) => !o)}
        />

        <div className="flex flex-1 overflow-hidden min-h-[calc(100dvh-56px)] w-full max-w-full">
          {user && (
            <Sidebar
              user={user}
              flaggedCount={flaggedCount}
              mobileOpen={mobileNavOpen}
              onCloseMobile={() => setMobileNavOpen(false)}
            />
          )}

          <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 bg-bg ios-scroll w-full max-w-full">
            <Routes>
              <Route path="/login" element={<LoginPage setUser={setUser} />} />

              {/* 1. Screening Workstation (Hero Operational Interface) */}
              <Route
                path="/screening"
                element={
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ScreeningPage user={user} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/scan"
                element={
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ScreeningPage user={user} />
                  </ProtectedRoute>
                }
              />

              {/* 2. Review Queue & Secondary Adjudication */}
              <Route
                path="/reviews"
                element={
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ReviewsQueuePage user={user} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/review/:logId"
                element={
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ReviewPage user={user} />
                  </ProtectedRoute>
                }
              />

              {/* 3. Cryptographic Audit Ledger */}
              <Route
                path="/audit"
                element={
                  <ProtectedRoute user={user} allowedRoles={['SUPERVISOR', 'ANALYST', 'ADMIN']}>
                    <AuditPage user={user} />
                  </ProtectedRoute>
                }
              />

              {/* 4. Institutional Screening Analytics */}
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute user={user} allowedRoles={['SUPERVISOR', 'ANALYST', 'ADMIN']}>
                    <AnalyticsPage user={user} />
                  </ProtectedRoute>
                }
              />

              {/* 5. Master Administration & Configurations */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute user={user} allowedRoles={['ADMIN']}>
                    <AdminPage user={user} />
                  </ProtectedRoute>
                }
              />

              {/* 6. Station Overview */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ANALYST', 'ADMIN']}>
                    <DashboardPage user={user} />
                  </ProtectedRoute>
                }
              />

              {/* Default fallbacks: Route straight to role-appropriate initial workstation if logged in, else Login */}
              <Route path="/" element={<Navigate to={user ? (user.role === 'ANALYST' ? '/analytics' : '/screening') : '/login'} replace />} />
              <Route path="*" element={<Navigate to={user ? (user.role === 'ANALYST' ? '/analytics' : '/screening') : '/login'} replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  );
}

