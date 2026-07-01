import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Locale } from './resources';
import { resources } from './resources';

export async function initI18n(locale: Locale = 'cs'): Promise<typeof i18n> {
  if (i18n.isInitialized) {
    await i18n.changeLanguage(locale);
    return i18n;
  }

  await i18n.use(initReactI18next).init({
    resources,
    lng: locale,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });

  return i18n;
}

export { i18n };
