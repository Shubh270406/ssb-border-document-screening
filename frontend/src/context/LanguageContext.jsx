import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import translations from '../config/translations';

const LanguageContext = createContext({
  language: 'en',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key, fallback) => fallback || key,
  isHindi: false,
});

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem('ssb_lang');
      if (saved === 'hi' || saved === 'en') return saved;
      return 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('ssb_lang', language);
      document.documentElement.setAttribute('lang', language);
    } catch (e) {
      console.warn('Failed to persist language:', e);
    }
  }, [language]);

  const setLanguage = useCallback((newLang) => {
    if (newLang === 'en' || newLang === 'hi') {
      setLanguageState(newLang);
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'en' ? 'hi' : 'en'));
  }, []);

  /**
   * Central translation lookup function.
   * Preserves technical identifiers, numbers, and dynamically substitutes {placeholders}.
   */
  const t = useCallback(
    (key, fallback = '', params = null) => {
      const langDict = translations[language] || translations.en;
      let text = langDict[key];

      if (text === undefined || text === null) {
        // Fallback to English dictionary
        text = translations.en[key];
      }

      if (text === undefined || text === null) {
        text = fallback || key;
      }

      // If interpolation params provided, substitute them
      if (params && typeof params === 'object') {
        Object.keys(params).forEach((paramKey) => {
          text = text.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(params[paramKey]));
        });
      }

      return text;
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t,
        isHindi: language === 'hi',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

export default LanguageContext;
