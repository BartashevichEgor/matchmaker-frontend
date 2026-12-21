import { tr, useLocale } from '../../shared/i18n/index';
import type { ReactNode } from 'react';
import { LanguageSelector } from '../../shared/i18n/LanguageSelector';

type AuthPageLayoutProps = {
  children: ReactNode;
};

export function AuthPageLayout({ children }: AuthPageLayoutProps) {
  useLocale();
  return (
    <main className="auth-page-layout">
      <LanguageSelector />
      <section className="auth-page-layout__visual" aria-label={tr('presentation_panel')}>
        <div className="auth-page-layout__visual-art" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="auth-page-layout__visual-content">
          <h1>Matchmaker</h1>
          <p>{tr('teams_start_with_a_match')}</p>
        </div>
      </section>

      <section className="auth-page-layout__form">
        <div className="section-card auth-page">
          {children}
        </div>
      </section>
    </main>
  );
}
