import React from 'react';

export default function Tabs({
  tabs = [],
  activeTab,
  onChange,
  className = '',
  tabClassName = '',
}) {
  return (
    <div className={`flex items-center border-b border-border gap-1 overflow-x-auto ios-scroll select-none ${className}`}>
      {tabs.map((tab) => {
        const id = typeof tab === 'string' ? tab : tab.id;
        const label = typeof tab === 'string' ? tab : tab.label;
        const count = typeof tab === 'object' ? tab.count : undefined;
        const Icon = typeof tab === 'object' ? tab.icon : null;
        const isActive = activeTab === id;

        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium cursor-pointer border-b-2 -mb-[1px] transition-colors whitespace-nowrap ${
              isActive
                ? 'border-accent text-accent font-semibold bg-accent-subtle/50'
                : 'border-transparent text-ink-secondary hover:text-ink hover:border-border-strong'
            } ${tabClassName}`}
          >
            {Icon && <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-accent' : 'text-ink-secondary'}`} />}
            <span>{label}</span>
            {count !== undefined && count !== null && (
              <span
                className={`ml-1 text-[10px] font-mono-code px-1.5 py-0.2 rounded-sm border ${
                  isActive
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface-alt text-ink-secondary border-border'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
