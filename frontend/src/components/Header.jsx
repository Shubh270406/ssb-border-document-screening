import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCheckpoints, getAuditLogs, switchCheckpoint, logoutOfficer } from '../services/api';
import TopBar from './TopBar';
import SystemDiagnosticsModal from './SystemDiagnosticsModal';

export default function Header({ user, setUser, onFlaggedCountChange, onToggleMobileNav }) {
  const navigate = useNavigate();
  const [isDiagOpen, setIsDiagOpen] = useState(false);
  const [checkpoints, setCheckpoints] = useState([]);
  const [selectedCp, setSelectedCp] = useState(null);

  useEffect(() => {
    if (!user || !user.badge_id) return;

    getCheckpoints()
      .then((cps) => {
        setCheckpoints(cps || []);
        if (user && user.checkpoint_id) {
          const current = (cps || []).find((c) => c.id === user.checkpoint_id || c.checkpoint_code === user.checkpoint_id);
          if (current) setSelectedCp(current);
        } else if (cps && cps.length > 0) {
          setSelectedCp(cps[0]);
        }
      })
      .catch(() => {});

    // Poll flagged count for reviews badge ONLY when actively authenticated
    if (user && user.badge_id && user.role) {
      getAuditLogs({ limit: 50 })
        .then((logs) => {
          const flagged = (logs || []).filter(
            (l) => (l.risk_level === 'HIGH' || l.risk_level === 'MEDIUM') && (!l.officer_decision || l.officer_decision === 'PENDING')
          ).length;
          if (onFlaggedCountChange) onFlaggedCountChange(flagged);
        })
        .catch(() => {});
    }
  }, [user, onFlaggedCountChange]);

  const handleCheckpointChange = async (e) => {
    const cpId = e.target.value;
    try {
      const data = await switchCheckpoint(cpId, user?.badge_id);
      const found = checkpoints.find((c) => c.id === data.checkpoint_id || c.checkpoint_code === data.checkpoint_id) || {
        id: data.checkpoint_id,
        checkpoint_code: data.checkpoint_id,
        name: data.checkpoint_location,
      };
      setSelectedCp(found);
      const updatedUser = {
        ...user,
        ...data,
      };
      setUser(updatedUser);
      localStorage.setItem('ssb_officer', JSON.stringify(updatedUser));
    } catch (err) {
      console.warn('Backend denied checkpoint switch:', err);
      alert(err.response?.data?.detail || 'Checkpoint authorization failed: you are not assigned to operate this terminal.');
    }
  };

  const handleLogout = async () => {
    try {
      await logoutOfficer();
    } catch (e) {
      console.warn('Logout error:', e);
    }
    setUser(null);
    localStorage.removeItem('ssb_token');
    localStorage.removeItem('ssb_officer');
    navigate('/login');
  };

  return (
    <>
      <TopBar
        user={user}
        checkpoints={checkpoints}
        selectedCheckpoint={selectedCp}
        onCheckpointChange={handleCheckpointChange}
        onOpenDiagnostics={() => setIsDiagOpen(true)}
        onLogout={handleLogout}
        onToggleMobileNav={onToggleMobileNav}
      />

      <SystemDiagnosticsModal
        isOpen={isDiagOpen}
        onClose={() => setIsDiagOpen(false)}
      />
    </>
  );
}
