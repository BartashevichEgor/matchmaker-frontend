import i18next from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import ru from './ru.json';
import en from './en.json';

export const supportedLanguages = ['ru', 'en'] as const;
export type UiLanguage = (typeof supportedLanguages)[number];
export const languageStorageKey = 'matchmaker:v1:ui-language';

export function resolveLanguage(value: string | null | undefined): UiLanguage | undefined {
  const language = value?.toLowerCase().split('-')[0];
  return supportedLanguages.find((item) => item === language);
}

function initialLanguage(): UiLanguage {
  try {
    const saved = resolveLanguage(window.localStorage.getItem(languageStorageKey));
    if (saved) return saved;
  } catch { /* Storage may be unavailable. */ }
  if (typeof navigator !== 'undefined') {
    for (const language of navigator.languages ?? [navigator.language]) {
      const supported = resolveLanguage(language);
      if (supported) return supported;
    }
  }
  return 'ru';
}

void i18next.use(initReactI18next).init({
  resources: { ru: { translation: ru }, en: { translation: en } },
  lng: initialLanguage(),
  fallbackLng: 'ru',
  supportedLngs: [...supportedLanguages],
  keySeparator: false,
  initAsync: false,
  interpolation: { escapeValue: false },
});

function updateDocumentLanguage(language: string) {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}
updateDocumentLanguage(i18next.resolvedLanguage ?? 'ru');
i18next.on('languageChanged', updateDocumentLanguage);

export function setLanguage(language: UiLanguage) {
  try { window.localStorage.setItem(languageStorageKey, language); } catch { /* Storage may be unavailable. */ }
  void i18next.changeLanguage(language);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== languageStorageKey) return;
    void i18next.changeLanguage(resolveLanguage(event.newValue) ?? 'ru');
  });
}

export function tr(key: string, values: Record<string, unknown> = {}): string {
  return String(i18next.t(key, values));
}

export function useLocale(): UiLanguage {
  const { i18n } = useTranslation();
  return resolveLanguage(i18n.resolvedLanguage ?? i18n.language) ?? 'ru';
}

// Errors may have been produced before the user changed languages.
const messageKeys = new Map<string, string>();
for (const [key, value] of Object.entries(ru)) messageKeys.set(value, key);
for (const [key, value] of Object.entries(en)) messageKeys.set(value, key);

const messageTemplates = [...messageKeys.entries()]
  .filter(([value]) => /\{\{v\d+\}\}/.test(value))
  .map(([value, key]) => {
    const names: string[] = [];
    const pattern = value.split(/(\{\{v\d+\}\})/).map((part) => {
      const variable = part.match(/^\{\{(v\d+)\}\}$/);
      if (variable) {
        names.push(variable[1]);
        return '(.*?)';
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    return { key, names, pattern: new RegExp('^' + pattern + '$') };
  });

export function localizeMessage(message: string): string;
export function localizeMessage(message: string | null | undefined): string | null | undefined;
export function localizeMessage(message: string | null | undefined): string | null | undefined {
  if (message == null) return message;
  const key = messageKeys.get(message);
  if (key) return tr(key);
  for (const template of messageTemplates) {
    const match = message.match(template.pattern);
    if (match) {
      return tr(template.key, Object.fromEntries(template.names.map((name, index) => [name, match[index + 1]])));
    }
  }
  return message;
}

export default i18next;
