import React from 'react';
import { Check, Loader2 } from 'lucide-react';

export default function ScreeningPipeline({
  currentStageIndex = 0,
  elapsedTime = '0.0',
  stageDetails = {},
  isComplete = false,
}) {
  const stages = [
    {
      code: '01',
      name: 'DOCUMENT',
      desc: stageDetails.document || 'Image acquisition & pre-processing',
      activeDesc: 'Normalizing resolution & geometric boundaries…',
      doneDesc: stageDetails.document || 'Document boundaries detected & framed',
    },
    {
      code: '02',
      name: 'OCR ENGINE',
      desc: stageDetails.ocr || 'Optical character recognition',
      activeDesc: 'Extracting textual zones & optical characters…',
      doneDesc: stageDetails.ocr || 'Fields extracted & mapped to schema',
    },
    {
      code: '03',
      name: 'VALIDATION',
      desc: stageDetails.validation || 'MRZ checksum & format rules',
      activeDesc: 'Validating ICAO 9303 checksums & date bounds…',
      doneDesc: stageDetails.validation || 'Checksums & validity bounds verified',
    },
    {
      code: '04',
      name: 'WATCHLIST',
      desc: stageDetails.reference || 'Law enforcement blacklist cross-reference',
      activeDesc: 'Querying national watchlists & blacklist index…',
      doneDesc: stageDetails.reference || 'Reference registry cross-check clear',
    },
    {
      code: '05',
      name: 'FORENSICS',
      desc: stageDetails.forensics || 'Deep tamper & ELA analysis',
      activeDesc: 'Running ELA, DCT block & boundary discontinuity tests…',
      doneDesc: stageDetails.forensics || 'Forensic signal analysis completed',
    },
    {
      code: '06',
      name: 'BIOMETRICS',
      desc: stageDetails.biometrics || 'Facial embedding & liveness match',
      activeDesc: 'Extracting 512-D spatial embeddings & computing match…',
      doneDesc: stageDetails.biometrics || 'Biometric match & liveness verified',
    },
    {
      code: '07',
      name: 'RISK SCORING',
      desc: stageDetails.risk || 'Multi-factor Bayesian risk engine',
      activeDesc: 'Synthesizing weighted signals into composite score…',
      doneDesc: stageDetails.risk || 'Composite risk determination finalized',
    },
    {
      code: '08',
      name: 'AUDIT COMMIT',
      desc: stageDetails.audit || 'SHA-256 ledger cryptographic chaining',
      activeDesc: 'Hashing log block & appending to immutable ledger…',
      doneDesc: stageDetails.audit || 'Cryptographically committed to ledger',
    },
  ];

  const totalStages = stages.length;
  const progressPercent = isComplete
    ? 100
    : Math.min(100, Math.round(((currentStageIndex + 1) / totalStages) * 100));

  return (
    <div
      style={{
        backgroundColor: 'var(--surface-white)',
        border: '1px solid var(--border-hairline)',
        borderRadius: '6px',
        padding: '24px',
        width: '100%',
        maxWidth: '480px',
        boxShadow: '0 4px 16px rgba(16, 24, 40, 0.08)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          paddingBottom: '14px',
          borderBottom: '1px solid var(--border-hairline)',
          marginBottom: '16px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
            OPERATIONAL PIPELINE
          </div>
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-main)', marginTop: '2px' }}>
            {isComplete ? 'Verification Completed' : 'Executing Screening Workflow'}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="font-mono-code tabular-nums" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy-accent)' }}>
            {elapsedTime}s
          </span>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
            LATENCY
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div style={{ marginBottom: '18px' }}>
        <div
          style={{
            height: '4px',
            backgroundColor: 'var(--surface-neutral)',
            borderRadius: '2px',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <div
            style={{
              height: '100%',
              backgroundColor: isComplete ? 'var(--status-green-text)' : 'var(--navy-accent)',
              width: `${progressPercent}%`,
              transition: 'width 180ms ease-out',
            }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
          <span>Stage {Math.min(currentStageIndex + 1, totalStages)} of {totalStages}</span>
          <span className="tabular-nums">{progressPercent}%</span>
        </div>
      </div>

      {/* Pipeline Stage Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {stages.map((st, idx) => {
          const isDone = isComplete || idx < currentStageIndex;
          const isActive = !isComplete && idx === currentStageIndex;
          const isPending = !isComplete && idx > currentStageIndex;

          return (
            <div
              key={st.code}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '7px 10px',
                borderRadius: '4px',
                backgroundColor: isActive
                  ? 'var(--navy-accent-light)'
                  : isDone
                  ? '#fbfcfd'
                  : 'transparent',
                border: isActive
                  ? '1px solid #c9d8ec'
                  : '1px solid transparent',
                transition: 'all 150ms ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  className="font-mono-code"
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: isActive ? 'var(--navy-accent)' : isDone ? 'var(--text-muted)' : 'var(--text-subtle)',
                    width: '18px',
                  }}
                >
                  {st.code}
                </span>

                <div style={{ lineHeight: 1.25 }}>
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: isActive ? 'var(--navy-accent)' : isDone ? 'var(--text-main)' : 'var(--text-muted)',
                      letterSpacing: '0.2px',
                    }}
                  >
                    {st.name}
                  </div>
                  <div
                    style={{
                      fontSize: '10.5px',
                      color: isActive ? '#2563eb' : isDone ? '#475569' : '#98a2b3',
                    }}
                  >
                    {isActive ? st.activeDesc : isDone ? st.doneDesc : st.desc}
                  </div>
                </div>
              </div>

              {/* Status Symbol */}
              <div>
                {isDone ? (
                  <span
                    style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      backgroundColor: '#f0fdf4',
                      border: '1px solid #dcfce7',
                      color: '#166534',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '10px',
                    }}
                  >
                    <Check style={{ width: '11px', height: '11px', strokeWidth: 3 }} />
                  </span>
                ) : isActive ? (
                  <span
                    style={{
                      width: '18px',
                      height: '18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--navy-accent)',
                    }}
                  >
                    <Loader2 style={{ width: '13px', height: '13px', animation: 'spin 1s linear infinite' }} />
                  </span>
                ) : (
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--border-hairline)',
                      marginRight: '6px',
                      display: 'inline-block',
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
