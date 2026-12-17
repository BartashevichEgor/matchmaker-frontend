import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';
import { getProfileDisplayName } from '../../entities/profile/model/profile.types';
import { Accordion } from '../../shared/ui/Accordion';
import { useProfileDraft } from '../../features/profile-edit/model/use-profile-draft';
import { ApiClientError } from '../../shared/lib/api-client';
import { getProfile, getRole, getRoles, getSkills, updateProfile, type CatalogItem, type CardSkill } from '../../shared/lib/api/cards-api';
import { SkillPicker } from '../../features/skills/ui/SkillPicker';
import { RolePicker } from '../../features/roles/ui/RolePicker';
import { deleteProfilePhoto, getOwnProfilePhoto, uploadProfilePhoto } from '../../shared/lib/api/profile-photo-api';
import { ProfilePhotoCropper } from '../../features/profile-photo/ui/ProfilePhotoCropper';

export function CreateProfilePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(searchParams.get('step') === '2' ? 2 : 1);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [workFormatOpen, setWorkFormatOpen] = useState(false);
  const { draft, updateDraft } = useProfileDraft();
  const displayName = getProfileDisplayName(draft);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<CatalogItem[]>([]);
  const [preservedSkillLevels, setPreservedSkillLevels] = useState<CardSkill[]>([]);
  const [formState, setFormState] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading');
  const [formError, setFormError] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<File>();
  const [workFormat, setWorkFormat] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [interests, setInterests] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [retry, setRetry] = useState(0);
  const [photoUrl, setPhotoUrl] = useState<string>();
  const aboutRef = useRef<HTMLTextAreaElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoUrlRef = useRef<string>();
  const updatePhotoUrl = (url?: string) => {
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = url;
    setPhotoUrl(url);
  };

  const updateSelectedSkills = (skills: CatalogItem[]) => {
    const selectedIds = new Set(skills.map((skill) => skill.id));
    setSelectedSkills(skills);
    setPreservedSkillLevels((current) => current.filter((skill) => !selectedIds.has(skill.skill_id)));
  };

  useEffect(() => () => { if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current); }, []);

  useEffect(() => {
    if (step === 1 && formError.startsWith('Заполните обязательное поле «О себе»')) aboutRef.current?.focus();
  }, [formError, step]);

  useEffect(() => {
    const controller = new AbortController();
    setFormState('loading'); setFormError('');
    Promise.all([getProfile(controller.signal), getRoles(controller.signal), getSkills(controller.signal)]).then(async ([profile, roleItems, skillItems]) => {
      let allRoleItems = roleItems;
      if (profile.role_id && !roleItems.some((item) => item.id === profile.role_id)) {
        try { allRoleItems = [...roleItems, await getRole(profile.role_id, controller.signal)]; }
        catch { /* The selected legacy role remains editable after a catalog refresh. */ }
      }
      setRoles(allRoleItems);
      const knownSkillIds = new Set(skillItems.map((skill) => skill.id));
      setSelectedSkills(profile.skills.flatMap((item) => {
        const skill = skillItems.find((candidate) => candidate.id === item.skill_id);
        return skill ? [skill] : [];
      }));
      setPreservedSkillLevels(profile.skills.filter((item) => !knownSkillIds.has(item.skill_id)));
      if (profile.has_photo) getOwnProfilePhoto().then((blob) => {
        if (!controller.signal.aborted) updatePhotoUrl(URL.createObjectURL(blob));
      }).catch(() => { if (!controller.signal.aborted) setPhotoError('Не удалось загрузить фото профиля.'); });
      setWorkFormat(profile.work_format); setInterests(profile.interests);
      setBirthDate(profile.birth_date ?? '');
      updateDraft('firstName', profile.first_name); updateDraft('lastName', profile.last_name);
      updateDraft('about', profile.bio); updateDraft('experience', profile.experience);
      updateDraft('github', profile.github_url ?? ''); updateDraft('role', allRoleItems.find((item) => item.id === profile.role_id)?.name ?? '');
      setFormState('ready');
    }).catch((error: unknown) => { if (!controller.signal.aborted) { setFormError(error instanceof Error ? error.message : 'Не удалось загрузить профиль.'); setFormState('error'); } });
    return () => controller.abort();
  }, [retry]);

  const handlePhotoChange = (file?: File) => {
    if (!file) return;
    setPhotoError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Выберите изображение JPEG, PNG или WebP.'); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Размер файла должен быть не больше 5 МБ.'); return;
    }
    setPendingPhoto(file);
  };

  const handlePhotoConfirm = async (file: File) => {
    setPhotoBusy(true); setPhotoError('');
    try {
      await uploadProfilePhoto(file);
      const blob = await getOwnProfilePhoto();
      updatePhotoUrl(URL.createObjectURL(blob));
      setPendingPhoto(undefined);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось загрузить фото.';
      setPhotoError(message);
      throw new Error(message);
    } finally { setPhotoBusy(false); }
  };

  const handlePhotoDelete = async () => {
    setPhotoBusy(true); setPhotoError('');
    try { await deleteProfilePhoto(); updatePhotoUrl(undefined); }
    catch (error) { setPhotoError(error instanceof Error ? error.message : 'Не удалось удалить фото.'); }
    finally { setPhotoBusy(false); }
  };

  const saveProfile = async () => {
    const role = roles.find((item) => item.name === draft.role);
    if (!draft.firstName.trim() || !draft.lastName.trim() || !draft.about.trim() || !role) {
      setStep(1);
      setFormError(!draft.about.trim()
        ? 'Заполните обязательное поле «О себе», чтобы продолжить.'
        : 'Заполните имя, фамилию и роль, чтобы продолжить.');
      if (!draft.about.trim()) aboutRef.current?.focus();
      return;
    }
    if (!(selectedSkills.length + preservedSkillLevels.length)) {
      setFormError('Выберите хотя бы один навык из каталога.'); return;
    }
    setFormState('saving'); setFormError('');
    try {
      await updateProfile({ first_name: draft.firstName.trim(), last_name: draft.lastName.trim(), bio: draft.about.trim(), birth_date: birthDate || null, github_url: draft.github.trim() || null, experience: draft.experience.trim(), interests, role_id: role.id, visibility: 'published', work_format: workFormat, skills: [...preservedSkillLevels, ...selectedSkills.map((skill) => ({ skill_id: skill.id, level: 3 }))] });
      navigate('/profile');
    } catch (error) {
      setFormState('ready');
      setFormError(error instanceof ApiClientError && error.status === 409 ? 'Профиль конфликтует с текущими данными. Обновите страницу.' : error instanceof Error ? error.message : 'Не удалось сохранить профиль.');
    }
  };

  const continueToSkills = () => {
    const role = roles.find((item) => item.name === draft.role);
    if (!draft.firstName.trim() || !draft.lastName.trim() || !role) {
      setFormError('Заполните имя, фамилию и роль, чтобы продолжить.'); return;
    }
    if (!draft.about.trim()) {
      setFormError('Заполните обязательное поле «О себе», чтобы продолжить.');
      aboutRef.current?.focus();
      return;
    }
    setFormError('');
    setStep(2);
  };

  if (formState === 'loading') return <p role="status">Загружаем профиль…</p>;
  if (formState === 'error') return <section role="alert"><p>{formError}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button></section>;

  return (
    <section className="create-profile-page" aria-labelledby="create-profile-title">
      <form className="create-profile-form" onSubmit={(event) => event.preventDefault()}>
        <h1 id="create-profile-title">Создание профиля</h1>
        <p className="create-profile-form__step">Шаг {step} из 2 · {step === 1 ? 'Основное' : 'Навыки и образование'}</p>
        <div className="create-profile-form__progress"><span className={step === 2 ? 'is-complete' : ''} /></div>

        {step === 1 ? (
          <div className="create-profile-form__body">
            <div className="create-profile-name-grid">
              <label className="create-profile-field">
                <span>Имя *</span>
                <input placeholder="Ваше имя" value={draft.firstName} onChange={(event) => updateDraft('firstName', event.target.value)} />
              </label>
              <label className="create-profile-field">
                <span>Фамилия *</span>
                <input placeholder="Ваша фамилия" value={draft.lastName} onChange={(event) => updateDraft('lastName', event.target.value)} />
              </label>
            </div>

            <div className="create-profile-field"><RolePicker value={roles.filter((role) => role.name === draft.role)} onChange={(items) => {
              const role = items[0];
              if (role) setRoles((current) => current.some((item) => item.id === role.id) ? current : [...current, role]);
              updateDraft('role', role?.name ?? '');
            }} multiple={false} label="Роль в команде *" allowCreate /></div>
            <label className="create-profile-field create-profile-photo-about">
              <span>О себе *</span>
              <textarea ref={aboutRef} aria-required="true" placeholder="Расскажите о себе и своих проектах" value={draft.about} onChange={(event) => updateDraft('about', event.target.value)} />
            </label>

            <Accordion
              className="create-profile-accordion"
              title="Фото профиля (необязательно)"
              open={photoOpen}
              onToggle={() => setPhotoOpen((open) => !open)}
            >
              <div className="create-profile-photo">
                <ProfileAvatar name={displayName || 'Ваш профиль'} src={photoUrl} className="create-profile-photo__avatar" />
                <span>
                  <strong>{photoUrl ? 'Фото профиля' : 'Добавьте фото профиля'}</strong>
                  <small>JPEG, PNG или WebP · до 5 МБ</small>
                  <label className="button button-secondary create-profile-photo__button">
                    {photoBusy ? 'Обрабатываем…' : photoUrl ? 'Заменить фото' : 'Загрузить фото'}
                    <input aria-label="Загрузить фото профиля" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={(event) => { void handlePhotoChange(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                  </label>
                  {photoUrl ? <button className="create-profile-photo__remove" type="button" disabled={photoBusy} onClick={() => void handlePhotoDelete()}>Удалить фото</button> : null}
                </span>
              </div>
              {photoError ? <p role="alert">{photoError}</p> : null}
            </Accordion>

            {pendingPhoto ? <ProfilePhotoCropper file={pendingPhoto} name={displayName || 'Ваш профиль'} onCancel={() => setPendingPhoto(undefined)} onConfirm={handlePhotoConfirm} /> : null}

            {formError ? <p role="alert">{formError}</p> : null}
            <small className="create-profile-required">* Обязательные поля</small>
            <button className="button button-primary create-profile-submit" type="button" onClick={continueToSkills}>
              Далее: навыки и образование
            </button>
          </div>
        ) : (
          <div className="create-profile-form__body">
            <div className="create-profile-field">
              <span>Навыки *</span>
              <SkillPicker value={selectedSkills} onChange={updateSelectedSkills} multiple label="Поиск и добавление навыков" allowCreate />
              {preservedSkillLevels.length ? <small>Ранее сохранённые навыки также будут сохранены.</small> : null}
            </div>

            <label className="create-profile-field">
              <span>Опыт работы</span>
              <input placeholder="Учебные и личные проекты" value={draft.experience} onChange={(event) => updateDraft('experience', event.target.value)} />
            </label>
            <label className="create-profile-field">
              <span>Дата рождения</span>
              <input type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} />
            </label>
            <label className="create-profile-field">
              <span>Интересы</span>
              <textarea value={interests} maxLength={2000} onChange={(event) => setInterests(event.target.value)} />
            </label>
            <Accordion
              className="create-profile-accordion"
              title="Формат работы"
              open={workFormatOpen}
              onToggle={() => setWorkFormatOpen((open) => !open)}
            >
              <fieldset className="create-profile-choice-list" aria-label="Формат работы">
                <legend>Как вам удобно работать?</legend>
                <label><input type="radio" name="profile-work-format" value="remote" checked={workFormat === 'remote'} onChange={() => setWorkFormat('remote')} /> Удалённо</label>
                <label><input type="radio" name="profile-work-format" value="hybrid" checked={workFormat === 'hybrid'} onChange={() => setWorkFormat('hybrid')} /> Гибрид</label>
                <label><input type="radio" name="profile-work-format" value="onsite" checked={workFormat === 'onsite'} onChange={() => setWorkFormat('onsite')} /> В офисе</label>
              </fieldset>
            </Accordion>
            <small className="create-profile-required">Опыт, дата рождения и интересы необязательны.</small>
            <div className="create-profile-actions">
              <button className="create-profile-back" type="button" onClick={() => setStep(1)}>Назад</button>
              <button className="button button-primary create-profile-submit" type="button" disabled={formState === 'saving'} onClick={() => void saveProfile()}>
                {formState === 'saving' ? 'Сохраняем…' : 'Сохранить профиль'}
              </button>
            </div>
            {formError ? <p role="alert">{formError}</p> : null}
          </div>
        )}
      </form>
    </section>
  );
}
