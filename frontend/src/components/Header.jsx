import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCheckpoints, getAuditLogs } from '../services/api';
import TopBar from './TopBar';
import SystemDiagnosticsModal from './SystemDiagnosticsModal';

export default function Header({ user, setUser, onFlaggedCountChange, onToggleMobileNav }) {
  const navigate = useNavigate();
  const [isDiagOpen, setIsDiagOpen] = useState(false);
  const [checkpoints, setCheckpoints] = useState([]);
  const [selectedCp, setSelectedCp] = useState(null);

  useEffect(() => {
    getCheckpoints()
      .then((cps) => {
        setCheckpoints(cps || []);
        if (user && user.checkpoint_id) {
          const current = (cps || []).find((c) => c.id === user.checkpoint_id);
          if (current) setSelectedCp(current);
        } else if (cps && cps.length > 0) {
          setSelectedCp(cps[0]);
        }
      })
      .catch(() => {});

    // Poll flagged count for reviews badge
    getAuditLogs({ limit: 50 })
      .then((logs) => {
        const flagged = (logs || []).filter(
          (l) => (l.risk_level === 'HIGH' || l.risk_level === 'MEDIUM') && (!l.officer_decision || l.officer_decision === 'PENDING')
        ).length;
        if (onFlaggedCountChange) onFlaggedCountChange(flagged);
      })
      .catch(() => {});
  }, [user, onFlaggedCountChange]);

  const handleCheckpointChange = (e) => {
    const cpId = e.target.value;
    const found = checkpoints.find((c) => c.id === cpId);
    if (found) {
      setSelectedCp(found);
      const updatedUser = {
        ...user,
        checkpoint_id: found.id,
        checkpoint_location: found.name,
      };
      setUser(updatedUser);
      localStorage.setItem('ssb_officer', JSON.stringify(updatedUser));
    }
  };

  const handleLogout = () => {
    setUser(null);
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
