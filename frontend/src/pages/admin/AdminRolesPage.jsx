import React from 'react';
import {
  ShieldCheck,
  Check,
  X,
  Lock,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminRolesPage() {
  const { t } = useLanguage();
  const roles = [
    {
      code: 'OFFICER',
      title: 'Border Screening Officer',
      description: 'Primary station personnel responsible for traveler biometric capture, physical document optical scanning, and initial advisory risk assessment.',
      scope: 'Terminal-Scoped (Assigned Checkpoint Only)',
      color: 'slate',
      badgeClass: 'bg-slate-800 text-slate-200 border-slate-700',
    },
    {
      code: 'SUPERVISOR',
      title: 'Station Checkpoint Supervisor',
      description: 'Field commanders authorized for secondary review queue adjudication, manual overrides, supervisor remarks, and local checkpoint audit trail review.',
      scope: 'Regional-Scoped (2-3 Assigned Checkpoints)',
      color: 'amber',
      badgeClass: 'bg-amber-950 text-amber-300 border-amber-800',
    },
    {
      code: 'ANALYST',
      title: 'Frontier Intelligence Analyst',
      description: 'Border-wide read-only intelligence investigators inspecting screening velocity, forensic risk distributions, and cryptographic chain consensus.',
      scope: 'Border-Wide (Unrestricted Read Clearance)',
      color: 'purple',
      badgeClass: 'bg-purple-950 text-purple-300 border-purple-800',
    },
    {
      code: 'ADMIN',
      title: 'Command System Administrator',
      description: 'Privileged control plane authorities managing personnel directories, terminal deployments, reference registries, and system parameters.',
      scope: 'Global (All Checkpoints & Administrative Modules)',
      color: 'blue',
      badgeClass: 'bg-blue-950 text-blue-300 border-blue-800',
    },
  ];

  const permissionsMatrix = [
    {
      category: 'OPERATIONAL SCREENING',
      features: [
        {
          name: 'Document Optical Scanning & Forensics',
          path: '/screening, /api/v1/screening/scan',
          officer: true,
          supervisor: true,
          analyst: false,
          admin: true,
        },
        {
          name: 'Traveler Biometric Live Camera Capture',
          path: '/screening/verify-face',
          officer: true,
          supervisor: true,
          analyst: false,
          admin: true,
        },
        {
          name: 'Primary Adjudication (Record Decision)',
          path: '/api/v1/screening/record-decision',
          officer: true,
          supervisor: true,
          analyst: false,
          admin: true,
        },
        {
          name: 'Secondary Review Queue',
          path: '/reviews, /review/:id',
          officer: true,
          supervisor: true,
          analyst: false,
          admin: true,
        },
      ],
    },
    {
      category: 'AUDIT & INTELLIGENCE',
      features: [
        {
          name: 'Checkpoint Screening Audit Logs',
          path: '/audit, /api/v1/audit/logs',
          officer: false,
          supervisor: true,
          analyst: true,
          admin: true,
        },
        {
          name: 'Audit-Chain Cryptographic Verification',
          path: '/api/v1/audit/verify-chain',
          officer: false,
          supervisor: true,
          analyst: true,
          admin: true,
        },
        {
          name: 'Frontier Screening Analytics',
          path: '/analytics',
          officer: false,
          supervisor: true,
          analyst: true,
          admin: true,
        },
        {
          name: 'Audit Ledger CSV Data Export',
          path: '/api/v1/audit/export',
          officer: false,
          supervisor: true,
          analyst: true,
          admin: true,
        },
      ],
    },
    {
      category: 'PRIVILEGED CONTROL PLANE (ADMIN-ONLY)',
      features: [
        {
          name: 'Personnel Registry & Account Status Updates',
          path: '/admin/officers, /api/v1/officers',
          officer: false,
          supervisor: false,
          analyst: false,
          admin: true,
        },
        {
          name: 'Border Checkpoint Provisioning & Topology',
          path: '/admin/checkpoints, /api/v1/checkpoints [POST/PATCH]',
          officer: false,
          supervisor: false,
          analyst: false,
          admin: true,
        },
        {
          name: 'Synthetic Benchmark Reference Management',
          path: '/admin/reference-data, /api/v1/reference/documents',
          officer: false,
          supervisor: false,
          analyst: false,
          admin: true,
        },
        {
          name: 'Security Audit Events & Token Revocations',
          path: '/admin/audit, /api/v1/auth/security-events',
          officer: false,
          supervisor: false,
          analyst: false,
          admin: true,
        },
        {
          name: 'Privileged Control Plane Route Tree',
          path: '/admin, /admin/*',
          officer: false,
          supervisor: false,
          analyst: false,
          admin: true,
        },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-border">
        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-accent font-semibold mb-1">
          <ShieldCheck className="w-4 h-4" />
          <span>ACCESS CONTROL MATRIX // IMMUTABLE RBAC</span>
        </div>
        <h1 className="text-xl font-bold text-ink tracking-tight">
          {t('admin.roles_title', 'Roles & Permissions Reference')}
        </h1>
        <p className="text-xs text-ink-secondary mt-0.5">
          {t('admin.roles_subtitle', 'Server-authoritative Role-Based Access Control (RBAC) boundaries enforced across operational checkpoints and administrative control plane')}
        </p>
      </div>

      {/* Security Architecture Notice */}
      <div className="p-3.5 rounded-lg bg-accent/10 border border-accent/30 text-xs text-ink flex items-start gap-3">
        <Lock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-ink">Server-Authoritative Clearance Notice: </strong>
          Permissions below are immutable system standards evaluated server-side in Python via FastAPI dependency injection (<code className="text-accent font-mono font-semibold">require_roles</code>). Changing role assignments requires administrative account modification via the Personnel Directory.
        </div>
      </div>

      {/* Role Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {roles.map((role) => (
          <div key={role.code} className="p-4 rounded-lg bg-surface border border-border flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={`font-mono text-xs px-2 py-0.5 rounded font-bold border ${role.badgeClass}`}>
                  {role.code}
                </span>
              </div>
              <h3 className="text-xs font-bold text-ink mb-1">{role.title}</h3>
              <p className="text-[11px] text-ink-secondary leading-relaxed mb-3">
                {role.description}
              </p>
            </div>
            <div className="pt-2 border-t border-border text-[10px] font-mono text-ink-tertiary">
              <span className="text-ink-secondary">Jurisdiction:</span> {role.scope}
            </div>
          </div>
        ))}
      </div>

      {/* Permissions Matrix Table */}
      <div className="rounded-lg bg-surface border border-border overflow-hidden shadow-sm">
        <div className="px-4 py-3 bg-surface-alt border-b border-border flex items-center justify-between">
          <div className="text-xs font-bold uppercase tracking-wider text-ink">
            Operational Clearance Matrix
          </div>
          <span className="text-[10px] font-mono text-ink-tertiary">
            4 SYSTEM ROLES · 13 AUTHORIZATION DOMAINS
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[10px] uppercase tracking-wider text-ink-tertiary font-mono">
                <th className="px-4 py-2.5 font-medium">Domain & API Endpoint</th>
                <th className="px-4 py-2.5 font-medium text-center">Officer</th>
                <th className="px-4 py-2.5 font-medium text-center">Supervisor</th>
                <th className="px-4 py-2.5 font-medium text-center">Analyst</th>
                <th className="px-4 py-2.5 font-medium text-center">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {permissionsMatrix.map((group) => (
                <React.Fragment key={group.category}>
                  <tr className="bg-surface-alt/70">
                    <td colSpan={5} className="px-4 py-1.5 font-mono text-[10px] font-bold tracking-wider text-ink-secondary uppercase">
                      {group.category}
                    </td>
                  </tr>
                  {group.features.map((feat) => (
                    <tr key={feat.name} className="hover:bg-surface-alt/50 transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-ink">{feat.name}</div>
                        <div className="text-[10px] font-mono text-ink-tertiary">{feat.path}</div>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {feat.officer ? (
                          <Check className="w-4 h-4 text-emerald-400 mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-ink-tertiary mx-auto" />
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {feat.supervisor ? (
                          <Check className="w-4 h-4 text-emerald-400 mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-ink-tertiary mx-auto" />
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {feat.analyst ? (
                          <Check className="w-4 h-4 text-emerald-400 mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-ink-tertiary mx-auto" />
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {feat.admin ? (
                          <Check className="w-4 h-4 text-accent mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-ink-tertiary mx-auto" />
                        )}
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
