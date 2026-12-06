import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <main className="page-shell">
      <section className="hero-card">
        <p className="section-badge">Matchmaker</p>
        <h1>Подбор проектов и людей для совместной работы</h1>
        <p>
          Создайте профиль или проект, просматривайте карточки и находите команду после взаимной симпатии.
        </p>
        <div className="hero-actions">
          <Link to="/login" className="button button-primary">
            Войти
          </Link>
          <Link to="/register" className="button button-secondary">
            Зарегистрироваться
          </Link>
        </div>
      </section>
    </main>
  );
}
