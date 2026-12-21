import { tr, useLocale } from '../../shared/i18n/index';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  useLocale();
  return (
    <main className="page-shell">
      <section className="section-card">
        <p className="section-badge">404</p>
        <h1>{tr('page_not_found')}</h1>
        <p>{tr('check_the_address_or_return_to_the_home_page')}</p>
        <Link to="/" className="button button-primary">
          {tr('go_home')}
        </Link>
      </section>
    </main>
  );
}