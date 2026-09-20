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
    <div className={`w-full ${className}`}>
      {/* Responsive Track: Horizontal on desktop/tablet, vertical on mobile */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-1 md:gap-1.5 w-full">
        {stages.map((stage, idx) => {
          const isDone = stage.status === 'PASS' || (activeStageIndex !== null && idx < activeStageIndex);
          const isCurrent = activeStageIndex !== null && idx === activeStageIndex;
          const isFail = stage.status === 'FAIL' || stage.status === 'ANOMALY';
          const isWarn = stage.status === 'REVIEW' || stage.status === 'WARNING';
          const isSkipped = stage.status === 'SKIPPED' || stage.status === 'NOT_RUN' || stage.status === 'N/A';
          const isSelected = selectedStageKey && selectedStageKey === stage.key;
          const Icon = stage.icon;

          const isClickable = Boolean(onStageClick);

          // Node status styling
          let statusColor = 'text-text-muted';
          let statusBadge = 'bg-surface-secondary text-text-muted border-border';
          if (isFail) {
            statusColor = 'text-danger';
            statusBadge = 'bg-danger-subtle text-danger border-danger/30';
          } else if (isWarn) {
            statusColor = 'text-warning';
            statusBadge = 'bg-warning-subtle text-warning border-warning/30';
          } else if (isDone) {
            statusColor = 'text-success';
            statusBadge = 'bg-success-subtle text-success border-success/30';
          }

          return (
            <React.Fragment key={stage.key || idx}>
              {/* Node container: 48-64px per Section 31 */}
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => onStageClick && onStageClick(stage, idx)}
                className={`flex items-center gap-2 px-2 py-1.5 min-h-[48px] rounded-[6px] transition-all text-left flex-1 border ${
                  isSelected
                    ? 'bg-blue-subtle border-blue text-text-primary'
                    : 'bg-surface hover:bg-surface-secondary border-border text-text-secondary'
                } ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {/* Icon or Status Indicator */}
                <div className={`w-6 h-6 rounded-[4px] flex items-center justify-center shrink-0 border ${statusBadge}`}>
                  {isCurrent ? (
                    <Loader2 className="w-3 h-3 animate-spin text-blue" />
                  ) : isFail ? (
                    <X className="w-3 h-3 text-danger stroke-[3]" />
                  ) : isDone ? (
                    <Check className="w-3 h-3 text-success stroke-[3]" />
                  ) : Icon ? (
                    <Icon className="w-3 h-3" />
                  ) : (
                    <span className="font-mono text-[9px] font-bold">{idx + 1}</span>
                  )}
                </div>

                {/* Node info */}
                <div className="flex flex-col min-w-0 leading-tight">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-text-primary truncate">
                    {stage.name}
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono mt-0.5">
                    <span className={`font-bold ${statusColor}`}>
                      {stage.status || 'PASS'}
                    </span>
                    {stage.timing && (
                      <span className="text-text-muted tabular-nums">
                        · {stage.timing}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              {/* Connecting arrow / line on desktop */}
              {idx < stages.length - 1 && (
                <div className="hidden md:flex items-center text-text-muted text-[10px] font-mono select-none px-0.5 shrink-0">
                  →
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
