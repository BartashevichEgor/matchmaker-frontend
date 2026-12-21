import { tr, useLocale } from '../i18n/index';
export function AppLoader() {
  useLocale();
  return (
    <main className="app-loader" aria-busy="true" aria-label={tr('loading_application')}>
      <div className="app-loader__content">
        <img src="/assets/matchmaker-logo.png" alt="" />
        <h1>Matchmaker</h1>
        <p>{tr('teams_start_with_a_match')}</p>
        <div className="app-loader__progress" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <small>{tr('loading_application_text')}</small>
      </div>
    </main>
  );
}
