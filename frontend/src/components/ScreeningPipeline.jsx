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
      name: 'DOCUMENT INGESTION',
      desc: stageDetails.document || 'Image acquisition & geometric framing',
      activeDesc: 'Normalizing resolution & geometric boundaries…',
      doneDesc: stageDetails.document || 'Document boundaries framed & normalized',
    },
    {
      code: '02',
      name: 'OCR ENGINE',
      desc: stageDetails.ocr || 'Optical character recognition',
      activeDesc: 'Extracting textual zones & MRZ characters…',
      doneDesc: stageDetails.ocr || 'Biographical fields extracted & mapped',
    },
    {
      code: '03',
      name: 'VALIDATION',
      desc: stageDetails.validation || 'Checksum & format rules',
      activeDesc: 'Validating ICAO 9303 checksums & date bounds…',
      doneDesc: stageDetails.validation || 'Checksums & validity bounds verified',
    },
    {
      code: '04',
      name: 'WATCHLIST CROSS-CHECK',
      desc: stageDetails.reference || 'Law enforcement blacklist cross-reference',
      activeDesc: 'Querying national watchlists & blacklist index…',
      doneDesc: stageDetails.reference || 'Reference registry lookup complete',
    },
    {
      code: '05',
      name: 'FORENSIC ANALYSIS',
      desc: stageDetails.forensics || 'Deep tamper & ELA analysis',
      activeDesc: 'Running ELA, DCT block & boundary gradient tests…',
      doneDesc: stageDetails.forensics || 'Forensic signal analysis completed',
    },
    {
      code: '06',
      name: 'BIOMETRIC MATCH',
      desc: stageDetails.biometrics || 'Facial embedding & liveness match',
      activeDesc: 'Extracting 512-D spatial embeddings & computing similarity…',
      doneDesc: stageDetails.biometrics || 'Biometric match & liveness verified',
    },
    {
      code: '07',
      name: 'RISK SCORING',
      desc: stageDetails.risk || 'Multi-factor weighted risk engine',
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
    <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-md p-5 sm:p-6 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-baseline justify-between pb-3 border-b border-border">
        <div>
          <span className="text-[10px] font-semibold text-ink-tertiary uppercase tracking-[0.04em]">
            Operational Workflow
          </span>
          <h2 className="text-sm font-semibold text-ink mt-0.5">
            {isComplete ? 'Verification Completed' : 'Executing Screening Workflow'}
          </h2>
        </div>

        <div className="text-right">
          <span className="font-mono-code tabular-nums text-xs font-bold text-accent">
            {elapsedTime}s
          </span>
          <div className="text-[10px] text-ink-secondary">LATENCY</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="h-1.5 w-full bg-surface-alt border border-border rounded-sm overflow-hidden relative">
          <div
            className="h-full bg-accent transition-[width] duration-150"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-[10.5px] text-ink-secondary mt-1 font-mono-code">
          <span>Stage {Math.min(currentStageIndex + 1, totalStages)} of {totalStages}</span>
          <span>{progressPercent}%</span>
        </div>
      </div>

      {/* Pipeline Stage Items */}
      <div className="flex flex-col gap-1.5 max-h-[340px] overflow-y-auto pr-1 ios-scroll">
        {stages.map((st, idx) => {
          const isDone = isComplete || idx < currentStageIndex;
          const isActive = !isComplete && idx === currentStageIndex;

          return (
            <div
              key={st.code}
              className={`flex items-center justify-between p-2 rounded-sm border transition-colors ${
                isActive
                  ? 'bg-accent-subtle border-accent/40 text-ink'
                  : isDone
                  ? 'bg-surface-alt border-border text-ink'
                  : 'bg-transparent border-transparent text-ink-tertiary'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono-code text-[11px] font-semibold w-5 shrink-0 text-ink-secondary">
                  {st.code}
                </span>

                <div className="flex flex-col truncate">
                  <span className="text-xs font-semibold uppercase tracking-[0.03em] truncate">
                    {st.name}
                  </span>
                  <span className="text-[11px] text-ink-secondary truncate">
                    {isActive ? st.activeDesc : isDone ? st.doneDesc : st.desc}
                  </span>
                </div>
              </div>

              {/* Status Symbol */}
              <div className="shrink-0 ml-2">
                {isDone ? (
                  <span className="w-5 h-5 rounded-full bg-success text-white flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                ) : isActive ? (
                  <span className="w-5 h-5 flex items-center justify-center text-accent">
                    <Loader2 className="w-4 h-4 animate-spin stroke-[2.5]" />
                  </span>
                ) : (
                  <span className="w-2 h-2 rounded-full bg-border mr-1.5 inline-block" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
