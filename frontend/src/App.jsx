import React, { useState, useEffect } from 'react';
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
  const [user, setUser] = useState(null);
  const [flaggedCount, setFlaggedCount] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem('ssb_officer');
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch (e) {}
    } else {
      // Default demo officer state if none in localStorage
      setUser({
        id: 'off_001',
        badge_id: 'SSB-7741',
        full_name: 'Inspector R. K. Sharma',
        role: 'OFFICER',
        checkpoint_location: 'Raxaul Checkpoint Unit A',
      });
    }
  }, []);

  return (
    <Router>
      <div
        className="min-h-screen flex flex-col font-sans"
        style={{ backgroundColor: 'var(--canvas-bg)', color: 'var(--text-main)' }}
      >
        <Header user={user} setUser={setUser} onFlaggedCountChange={setFlaggedCount} />

        <div className="flex flex-1 overflow-hidden" style={{ minHeight: 'calc(100vh - 48px)' }}>
          {user && <Sidebar flaggedCount={flaggedCount} />}

          <main className="flex-1 overflow-y-auto min-w-0" style={{ backgroundColor: 'var(--canvas-bg)' }}>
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
