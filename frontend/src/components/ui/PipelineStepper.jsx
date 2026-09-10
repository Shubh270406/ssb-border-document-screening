import React from 'react';
import { Check, X, Loader2 } from 'lucide-react';

export default function PipelineStepper({
  stages = [],
  activeStageIndex = null,
  onStageClick,
  selectedStageKey = null,
  className = '',
}) {
  return (
    <div className={`w-full overflow-x-auto ios-scroll pb-1 ${className}`}>
      <div className="flex items-center min-w-max gap-1">
        {stages.map((stage, idx) => {
          const isDone = stage.status === 'PASS' || (activeStageIndex !== null && idx < activeStageIndex);
          const isCurrent = activeStageIndex !== null && idx === activeStageIndex;
          const isFail = stage.status === 'FAIL' || stage.status === 'ANOMALY';
          const isWarn = stage.status === 'REVIEW' || stage.status === 'WARNING';
          const isSkipped = stage.status === 'SKIPPED' || stage.status === 'NOT_RUN' || stage.status === 'N/A';
          const isSelected = selectedStageKey && selectedStageKey === stage.key;

          const isClickable = Boolean(onStageClick);

          // Node status styling
          let nodeBg = 'bg-surface border-border-strong text-ink-secondary';
          let nodeContent = <span className="font-mono-code text-[11px] font-semibold">{idx + 1}</span>;

          if (isFail) {
            nodeBg = 'bg-danger border-danger text-white';
            nodeContent = <X className="w-3.5 h-3.5 stroke-[3]" />;
          } else if (isWarn) {
            nodeBg = 'bg-warning border-warning text-white';
            nodeContent = <span className="font-mono-code text-[11px] font-bold">!</span>;
          } else if (isSkipped) {
            nodeBg = 'bg-surface-alt border-border text-ink-tertiary';
            nodeContent = <span className="font-mono-code text-[11px] font-bold">—</span>;
          } else if (isDone) {
            nodeBg = 'bg-success border-success text-white';
            nodeContent = <Check className="w-3.5 h-3.5 stroke-[3]" />;
          } else if (isCurrent) {
            nodeBg = 'bg-accent border-accent text-white ring-4 ring-accent/20';
            nodeContent = <Loader2 className="w-3.5 h-3.5 animate-spin stroke-[2.5]" />;
          }

          return (
            <React.Fragment key={stage.key || idx}>
              {/* Stage Step Item */}
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => onStageClick && onStageClick(stage, idx)}
                className={`flex items-center gap-2 px-2 py-1.5 rounded transition-all text-left group ${
                  isSelected ? 'bg-accent-subtle ring-1 ring-accent' : 'hover:bg-surface-alt'
                } ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {/* Numbered / Status Node */}
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-transform ${nodeBg}`}
                >
                  {nodeContent}
                </div>

                {/* Stage Label & Timing */}
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.03em] text-ink whitespace-nowrap">
                    {stage.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {stage.timing && (
                      <span className="font-mono-code text-[10px] text-ink-secondary tabular-nums">
                        {stage.timing}
                      </span>
                    )}
                    {stage.status && (
                      <span
                        className={`text-[9.5px] font-semibold uppercase ${
                          isFail
                            ? 'text-danger'
                            : isWarn
                            ? 'text-warning'
                            : isDone
                            ? 'text-success'
                            : 'text-ink-tertiary'
                        }`}
                      >
                        {stage.status}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              {/* Connecting line between stages */}
              {idx < stages.length - 1 && (
                <div
                  className={`h-0.5 w-4 sm:w-6 shrink-0 transition-colors ${
                    isDone || (activeStageIndex !== null && idx < activeStageIndex)
                      ? 'bg-success'
                      : 'bg-border'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
