import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ScreeningPage from './pages/ScreeningPage';
import ReviewsQueuePage from './pages/ReviewsQueuePage';
import ReviewPage from './pages/ReviewPage';
import AuditPage from './pages/AuditPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ssb_officer');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed parsing cached session:', e);
    }
    return {
      id: 'off_001',
      badge_id: 'SSB-7741',
      full_name: 'Inspector R. K. Sharma',
      role: 'OFFICER',
      checkpoint_location: 'Raxaul Checkpoint Unit A',
    };
  });
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
                element={user ? <ScreeningPage user={user} /> : <Navigate to="/login" replace />}
              />
              <Route
                path="/scan"
                element={user ? <ScreeningPage user={user} /> : <Navigate to="/login" replace />}
              />

              {/* 2. Review Queue & Secondary Adjudication */}
              <Route
                path="/reviews"
                element={user ? <ReviewsQueuePage user={user} /> : <Navigate to="/login" replace />}
              />
              <Route
                path="/review/:logId"
                element={user ? <ReviewPage user={user} /> : <Navigate to="/login" replace />}
              />

              {/* 3. Cryptographic Audit Ledger */}
              <Route
                path="/audit"
                element={user ? <AuditPage user={user} /> : <Navigate to="/login" replace />}
              />

              {/* 4. Institutional Screening Analytics */}
              <Route
                path="/analytics"
                element={user ? <AnalyticsPage user={user} /> : <Navigate to="/login" replace />}
              />

              {/* 5. Master Administration & Configurations */}
              <Route
                path="/admin"
                element={user ? <AdminPage user={user} /> : <Navigate to="/login" replace />}
              />

              {/* 6. Station Overview */}
              <Route
                path="/dashboard"
                element={user ? <DashboardPage user={user} /> : <Navigate to="/login" replace />}
              />

              {/* Default fallbacks: Route straight to the flagship Screening Workstation */}
              <Route path="/" element={<Navigate to={user ? "/screening" : "/login"} replace />} />
              <Route path="*" element={<Navigate to={user ? "/screening" : "/login"} replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  );
}
