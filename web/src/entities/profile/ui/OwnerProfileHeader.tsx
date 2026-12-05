import { Link } from 'react-router-dom';
import type { CatalogItem, Profile } from '../../../shared/lib/api/cards-api';
import { getProfileDisplayName } from '../model/profile.types';
import { ProfileAvatar } from './ProfileAvatar';

type Props = {
  profile: Profile;
  roles: CatalogItem[];
  activeMode: 'profile' | 'project';
  photoUrl: string | null;
  projectEditAllowed?: boolean;
};

function BookmarkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="profile-bookmark-icon" focusable="false">
      <path d="M7 4.75A1.75 1.75 0 0 1 8.75 3h6.5A1.75 1.75 0 0 1 17 4.75V21l-5-3-5 3V4.75Z" />
    </svg>
  );
}

export function OwnerProfileHeader({ profile, roles, activeMode, photoUrl, projectEditAllowed = true }: Props) {
  const name = getProfileDisplayName({ firstName: profile.first_name, lastName: profile.last_name }) || `@${profile.username}`;
  const role = roles.find((item) => item.id === profile.role_id)?.name ?? 'Роль не указана';

  return (
    <header className="owner-profile-header">
      <div className="profile-card__identity">
        <ProfileAvatar name={name} src={photoUrl ?? undefined} className="profile-card__avatar" />
        <div>
          <h2>{name}</h2>
          <p className="profile-card__username">@{profile.username}</p>
          <p className="profile-card__role">{role}</p>
        </div>
      </div>

      <Link className="profile-favorite" to="/favorites">
        <BookmarkIcon />
        <span><strong>Избранное</strong><small>Сохранённые анкеты и проекты</small></span>
      </Link>

      <nav className="profile-card__actions" aria-label="Действия с профилем">
        {activeMode === 'profile' ? (
          <>
            <Link className="button button-secondary profile-card__edit" to="/profile/create?step=1">Редактировать профиль</Link>
            <Link className="button button-primary profile-card__project" to="/projects">Мой проект</Link>
          </>
        ) : (
          <>
            {projectEditAllowed ? <Link className="button button-secondary profile-card__edit" to="/projects/create?edit=1">Редактировать проект</Link> : null}
            <Link className="button button-primary profile-card__project" to="/profile">Мой профиль</Link>
          </>
        )}
      </nav>
    </header>
  );
}
