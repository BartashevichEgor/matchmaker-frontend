import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../../pages/login/LoginPage';
import { MockAuthProvider } from '../../test/MockAuthProvider';
import { emailSchema } from '../lib/auth/auth-schemas';
import i18n, { languageStorageKey, localizeMessage, resolveLanguage, setLanguage, tr } from './index';
import ru from './ru.json';
import en from './en.json';

afterEach(async () => {
  await i18n.changeLanguage('ru');
});

describe('web localization', () => {
  it('resolves supported language tags and rejects unsupported values', () => {
    expect(resolveLanguage('en-US')).toBe('en');
    expect(resolveLanguage('RU-ru')).toBe('ru');
    expect(resolveLanguage('fr-FR')).toBeUndefined();
  });

  it('switches the login form without losing input and saves the choice', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><MockAuthProvider><LoginPage /></MockAuthProvider></MemoryRouter>);
    const email = screen.getByRole('textbox', { name: 'E-mail' });
    await user.type(email, 'test@example.com');
    await user.click(screen.getByRole('button', { name: 'RU — сменить язык на английский' }));

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(email).toHaveValue('test@example.com');
    expect(localStorage.getItem(languageStorageKey)).toBe('en');
    expect(document.documentElement.lang).toBe('en');

    await user.click(screen.getByRole('button', { name: 'EN — Switch to Russian' }));
    expect(screen.getByRole('heading', { name: 'Вход' })).toBeInTheDocument();
  });

  it('localizes validation, interpolation, and Russian plurals', () => {
    const previousError = tr('too_many_messages_try_again_in_seconds', { v0: 12 });
    setLanguage('en');
    const invalid = emailSchema.safeParse('');
    expect(invalid.success).toBe(false);
    if (!invalid.success) expect(invalid.error.issues[0].message).toBe('Enter your email');
    expect(tr('nav_unread', { label: 'Notifications', count: 2 })).toBe('Notifications, 2 unread');
    expect(localizeMessage(previousError)).toBe('Too many messages. Try again in 12 seconds.');

    setLanguage('ru');
    expect(tr('unread_count', { count: 1 })).toBe('1 непрочитанное');
    expect(tr('unread_count', { count: 4 })).toBe('4 непрочитанных');
    expect(tr('unread_count', { count: 11 })).toBe('11 непрочитанных');
  });

  it('synchronizes language changes from another tab', () => {
    window.dispatchEvent(new StorageEvent('storage', { key: languageStorageKey, newValue: 'en' }));
    expect(i18n.resolvedLanguage).toBe('en');
  });

  it('keeps translation keys and interpolation variables in sync', () => {
    const russian = ru as Record<string, string>;
    const variables = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort();
    for (const [key, text] of Object.entries(en)) {
      expect(russian[key], key).toBeDefined();
      expect(variables(russian[key]), key).toEqual(variables(text));
    }
  });
});
