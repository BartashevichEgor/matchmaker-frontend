import { setLanguage, tr, useLocale } from './index';

export function LanguageSelector() {
  const language = useLocale();
  const nextLanguage = language === 'ru' ? 'en' : 'ru';
  const label = tr(nextLanguage === 'en' ? 'switch_to_english' : 'switch_to_russian', {
    current: language.toUpperCase(),
  });

  return (
    <button
      className="language-selector"
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setLanguage(nextLanguage)}
    >
      {language.toUpperCase()}
    </button>
  );
}
