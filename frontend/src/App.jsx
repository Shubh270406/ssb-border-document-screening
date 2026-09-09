import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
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
      <div className="min-h-screen flex flex-col font-sans" style={{ backgroundColor: 'var(--canvas-bg)' }}>
        <Header user={user} setUser={setUser} />
        <main className="flex-1">
          <Routes>
            <Route path="/login" element={<LoginPage setUser={setUser} />} />
            
            {/* 1. Dashboard */}
            <Route
              path="/dashboard"
              element={user ? <DashboardPage user={user} /> : <Navigate to="/login" replace />}
            />

            {/* 2. Screening Workstation */}
            <Route
              path="/screening"
              element={user ? <ScreeningPage user={user} /> : <Navigate to="/login" replace />}
            />
            {/* Backward compatibility alias */}
            <Route
              path="/scan"
              element={user ? <ScreeningPage user={user} /> : <Navigate to="/login" replace />}
            />

            {/* 3. Reviews Queue & Case Adjudication */}
            <Route
              path="/reviews"
              element={user ? <ReviewsQueuePage user={user} /> : <Navigate to="/login" replace />}
            />
            <Route
              path="/review/:logId"
              element={user ? <ReviewPage user={user} /> : <Navigate to="/login" replace />}
            />

            {/* 4. Cryptographic Audit Ledger */}
            <Route
              path="/audit"
              element={user ? <AuditPage user={user} /> : <Navigate to="/login" replace />}
            />

            {/* 5. Analytics & Supervisor Insights */}
            <Route
              path="/analytics"
              element={user ? <AnalyticsPage user={user} /> : <Navigate to="/login" replace />}
            />

            {/* 6. Administration & Configurations */}
            <Route
              path="/admin"
              element={user ? <AdminPage user={user} /> : <Navigate to="/login" replace />}
            />

            {/* Fallback routes */}
            <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
            <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

