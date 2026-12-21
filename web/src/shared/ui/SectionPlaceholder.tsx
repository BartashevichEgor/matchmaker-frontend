import { tr, useLocale } from '../i18n/index';
import { useParams } from 'react-router-dom';

type SectionPlaceholderProps = {
  title: string;
  description: string;
  matchIdFromParams?: boolean;
};

export function SectionPlaceholder({ title, description, matchIdFromParams }: SectionPlaceholderProps) {
  useLocale();
  const params = useParams();

  return (
    <div className="page-shell">
      <section className="section-card">
        <p className="section-badge">{tr('under_development')}</p>
        <h1>{title}</h1>
        <p>{description}</p>
        {matchIdFromParams && params.matchId ? (
          <p className="section-meta">matchId: {params.matchId}</p>
        ) : null}
      </section>
    </div>
  );
}
