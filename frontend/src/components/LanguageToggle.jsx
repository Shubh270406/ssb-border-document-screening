import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export default function LanguageToggle({ className = '' }) {
  const { setLanguage, isHindi } = useLanguage();

  return (
    <div
      className={`inline-flex items-center rounded border border-border bg-surface-alt p-0.5 select-none shrink-0 ${className}`}
      role="group"
      aria-label="Application Language"
      title="Switch Language / भाषा बदलें (EN | हिंदी)"
      data-testid="language-toggle"
    >
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={`px-2 py-0.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
          !isHindi
            ? 'bg-surface text-accent font-bold shadow-2xs border border-border/80'
            : 'text-ink-secondary hover:text-ink'
        }`}
        aria-pressed={!isHindi}
        aria-label="English"
      >
        EN
      </button>

      <span className="text-border-strong px-0.5 text-xs select-none">|</span>

      <button
        type="button"
        onClick={() => setLanguage('hi')}
        className={`px-2 py-0.5 text-xs font-medium rounded transition-colors cursor-pointer ${
          isHindi
            ? 'bg-surface text-accent font-bold shadow-2xs border border-border/80'
            : 'text-ink-secondary hover:text-ink'
        }`}
        aria-pressed={isHindi}
        aria-label="हिंदी (Hindi)"
      >
        हिंदी
      </button>
    </div>
  );
}
