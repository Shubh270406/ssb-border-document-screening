import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ProtectedRoute, { AdminRoute } from './components/ProtectedRoute';

// Public & Information Pages
import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import HowItWorksPage from './pages/HowItWorksPage';
import SecurityPage from './pages/SecurityPage';
import EvaluationTeamPage from './pages/EvaluationTeamPage';
import LoginPage from './pages/LoginPage';
import AdminLoginPage from './pages/AdminLoginPage';

// Operational Workstation Pages
import ScreeningPage from './pages/ScreeningPage';
import ReviewsQueuePage from './pages/ReviewsQueuePage';
import ReviewPage from './pages/ReviewPage';
import AuditPage from './pages/AuditPage';
import AnalyticsPage from './pages/AnalyticsPage';
import DashboardPage from './pages/DashboardPage';

// Admin Control Plane Components
import AdminShell from './components/admin/AdminShell';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminOfficersPage from './pages/admin/AdminOfficersPage';
import AdminCheckpointsPage from './pages/admin/AdminCheckpointsPage';
import AdminRolesPage from './pages/admin/AdminRolesPage';
import AdminReferenceDataPage from './pages/admin/AdminReferenceDataPage';
import AdminWatchlistsPage from './pages/admin/AdminWatchlistsPage';
import AdminConfigurationPage from './pages/admin/AdminConfigurationPage';
import AdminAuditPage from './pages/admin/AdminAuditPage';
import AdminSystemHealthPage from './pages/admin/AdminSystemHealthPage';

import { getCurrentUser } from './services/api';
import { getRoleHome } from './config/roleRouting';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';

/**
 * Operational Checkpoint Workstation Layout:
 * Renders the operational Header and Sidebar for checkpoint personnel.
 */
function OperationalLayout({
  user,
  setUser,
  flaggedCount,
  setFlaggedCount,
  mobileNavOpen,
  setMobileNavOpen,
  children,
}) {
  return (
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
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * Privileged Admin Control Plane Layout:
 * Enforces AdminRoute (403 for non-admin, redirect to /admin/login for unauthenticated)
 * and wraps verified administrators in the dedicated AdminShell.
 */
function AdminLayout({ user, setUser, children }) {
  return (
    <AdminRoute user={user}>
      <AdminShell user={user} setUser={setUser}>
        {children}
      </AdminShell>
    </AdminRoute>
  );
}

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
          if (err.response?.status === 401) {
            console.warn('Session expired or invalid, clearing authentication:', err);
            setUser(null);
            localStorage.removeItem('ssb_token');
            localStorage.removeItem('ssb_officer');
          } else {
            console.warn('Session verification non-401 response (or unreachable), preserving cached session:', err);
          }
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
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#07182D] text-white">
        <div className="w-8 h-8 rounded-full border-2 border-sky-400 border-t-transparent animate-spin mb-3" />
        <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300">
          Verifying SSB Personnel Credentials...
        </div>
      </div>
    );
  }

  return (
    <ThemeProvider>
      <LanguageProvider>
        <Router>
          <Routes>
            {/* =====================================================================
                1. PUBLIC / ENTRY & INFORMATION PAGES
            ===================================================================== */}
            <Route path="/" element={<LandingPage user={user} />} />
            <Route path="/about" element={<AboutPage user={user} />} />
            <Route path="/how-it-works" element={<HowItWorksPage user={user} />} />
            <Route path="/security" element={<SecurityPage user={user} />} />
            <Route path="/evaluation-team" element={<EvaluationTeamPage user={user} />} />
            <Route path="/login" element={<LoginPage setUser={setUser} />} />

            {/* =====================================================================
                2. DEDICATED ADMIN LOGIN ENTRY POINT
            ===================================================================== */}
            <Route path="/admin/login" element={<AdminLoginPage setUser={setUser} />} />

            {/* =====================================================================
                3. PRIVILEGED ADMIN CONTROL PLANE ROUTES (/admin/*)
            ===================================================================== */}
            <Route
              path="/admin"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminDashboardPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/officers"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminOfficersPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/checkpoints"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminCheckpointsPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/roles"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminRolesPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/reference"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminReferenceDataPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/reference-data"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminReferenceDataPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/watchlists"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminWatchlistsPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminConfigurationPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/configuration"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminConfigurationPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/audit"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminAuditPage user={user} />
                </AdminLayout>
              }
            />
            <Route
              path="/admin/system-health"
              element={
                <AdminLayout user={user} setUser={setUser}>
                  <AdminSystemHealthPage user={user} />
                </AdminLayout>
              }
            />

            {/* =====================================================================
                4. OPERATIONAL WORKSTATION ROUTES
            ===================================================================== */}
            {/* Screening Workstation */}
            <Route
              path="/screening"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ScreeningPage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />
            <Route
              path="/scan"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ScreeningPage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />

            {/* Review Queue & Secondary Adjudication */}
            <Route
              path="/review"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ReviewsQueuePage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />
            <Route
              path="/reviews"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ReviewsQueuePage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />
            <Route
              path="/review/:logId"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ADMIN']}>
                    <ReviewPage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />

            {/* Cryptographic Audit Ledger */}
            <Route
              path="/audit"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['SUPERVISOR', 'ANALYST', 'ADMIN']}>
                    <AuditPage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />

            {/* Institutional Screening Analytics */}
            <Route
              path="/analytics"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['SUPERVISOR', 'ANALYST', 'ADMIN']}>
                    <AnalyticsPage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />

            {/* Station Overview */}
            <Route
              path="/station"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ANALYST', 'ADMIN']}>
                    <DashboardPage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />
            <Route
              path="/dashboard"
              element={
                <OperationalLayout
                  user={user}
                  setUser={setUser}
                  flaggedCount={flaggedCount}
                  setFlaggedCount={setFlaggedCount}
                  mobileNavOpen={mobileNavOpen}
                  setMobileNavOpen={setMobileNavOpen}
                >
                  <ProtectedRoute user={user} allowedRoles={['OFFICER', 'SUPERVISOR', 'ANALYST', 'ADMIN']}>
                    <DashboardPage user={user} />
                  </ProtectedRoute>
                </OperationalLayout>
              }
            />

            {/* =====================================================================
                5. DEFAULT ROLE-AWARE ROUTING FALLBACKS
            ===================================================================== */}
            <Route
              path="*"
              element={<Navigate to={user ? getRoleHome(user.role) : '/'} replace />}
            />
          </Routes>
        </Router>
      </LanguageProvider>
    </ThemeProvider>
  );
}
