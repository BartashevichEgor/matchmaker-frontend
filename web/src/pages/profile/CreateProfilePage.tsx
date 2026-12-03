import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';
import { getProfileDisplayName } from '../../entities/profile/model/profile.types';
import { Accordion } from '../../shared/ui/Accordion';
import { SelectField } from '../../shared/ui/SelectField';
import { useProfileDraft } from '../../features/profile-edit/model/use-profile-draft';
import { ProfileSkillsInput } from '../../features/profile-edit/ui/ProfileSkillsInput';
import { normalizeSkillName } from '../../features/profile-edit/model/normalize-skill-name';
import { ApiClientError } from '../../shared/lib/api-client';
import { getProfile, getRoles, getSkills, updateProfile, updateProfileSkills, type CatalogItem } from '../../shared/lib/api/cards-api';
import { deleteProfilePhoto, getOwnProfilePhoto, uploadProfilePhoto } from '../../shared/lib/api/profile-photo-api';

export function CreateProfilePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(searchParams.get('step') === '2' ? 2 : 1);
  const [openSections, setOpenSections] = useState({ about: false, skills: false });
  const { draft, skillInput, setSkillInput, updateDraft, addSkill, removeSkill } = useProfileDraft();
  const displayName = getProfileDisplayName(draft);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<CatalogItem[]>([]);
  const [formState, setFormState] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading');
  const [formError, setFormError] = useState('');
  const [visibility, setVisibility] = useState<'draft' | 'published' | 'hidden'>('draft');
  const [workFormat, setWorkFormat] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [interests, setInterests] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [retry, setRetry] = useState(0);
  const [photoUrl, setPhotoUrl] = useState<string>();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoUrlRef = useRef<string>();
  const updatePhotoUrl = (url?: string) => {
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = url;
    setPhotoUrl(url);
  };

  useEffect(() => () => { if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current); }, []);

  useEffect(() => {
    const controller = new AbortController();
    setFormState('loading'); setFormError('');
    Promise.all([getProfile(controller.signal), getRoles(controller.signal), getSkills(controller.signal)]).then(([profile, roleItems, skillItems]) => {
      setRoles(roleItems); setSkillsCatalog(skillItems);
      if (profile.has_photo) getOwnProfilePhoto().then((blob) => {
        if (!controller.signal.aborted) updatePhotoUrl(URL.createObjectURL(blob));
      }).catch(() => { if (!controller.signal.aborted) setPhotoError('Не удалось загрузить фото профиля.'); });
      setVisibility(profile.visibility); setWorkFormat(profile.work_format); setInterests(profile.interests);
      setBirthDate(profile.birth_date ?? '');
      updateDraft('firstName', profile.first_name); updateDraft('lastName', profile.last_name);
      updateDraft('about', profile.bio); updateDraft('experience', profile.experience);
      updateDraft('github', profile.github_url ?? ''); updateDraft('role', roleItems.find((item) => item.id === profile.role_id)?.name ?? '');
      updateDraft('skills', profile.skills.map((item) => skillItems.find((skill) => skill.id === item.skill_id)?.name).filter((name): name is string => !!name));
      setFormState('ready');
    }).catch((error: unknown) => { if (!controller.signal.aborted) { setFormError(error instanceof Error ? error.message : 'Не удалось загрузить профиль.'); setFormState('error'); } });
    return () => controller.abort();
  }, [retry]);

  const handlePhotoChange = async (file?: File) => {
    if (!file) return;
    setPhotoError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Выберите изображение JPEG, PNG или WebP.'); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Размер файла должен быть не больше 5 МБ.'); return;
    }
    setPhotoBusy(true);
    try {
      await uploadProfilePhoto(file);
      const blob = await getOwnProfilePhoto();
      updatePhotoUrl(URL.createObjectURL(blob));
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Не удалось загрузить фото.');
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
    const skillsByName = new Map(skillsCatalog.map((skill) => [normalizeSkillName(skill.name), skill]));
    const unknownSkill = draft.skills.find((name) => !skillsByName.has(normalizeSkillName(name)));
    if (unknownSkill) {
      setFormError(`Навык «${unknownSkill}» не найден в каталоге. Выберите навык из списка.`);
      return;
    }
    const selectedSkills = [...new Map(draft.skills.map((name) => skillsByName.get(normalizeSkillName(name))!).map((skill) => [skill.id, skill])).values()];
    if (!draft.firstName.trim() || !draft.lastName.trim() || !draft.about.trim() || !role || !selectedSkills.length) {
      setFormError('Укажите имя, фамилию, описание, роль и хотя бы один навык из каталога.'); return;
    }
    setFormState('saving'); setFormError('');
    try {
      await updateProfileSkills(selectedSkills.map((skill) => ({ skill_id: skill.id, level: 3 })));
      await updateProfile({ first_name: draft.firstName.trim(), last_name: draft.lastName.trim(), bio: draft.about.trim(), birth_date: birthDate || null, github_url: draft.github.trim() || null, experience: draft.experience.trim(), interests, role_id: role.id, visibility, work_format: workFormat });
      navigate('/profile');
    } catch (error) {
      setFormState('ready');
      setFormError(error instanceof ApiClientError && error.status === 409 ? 'Профиль конфликтует с текущими данными. Обновите страницу.' : error instanceof Error ? error.message : 'Не удалось сохранить профиль.');
    }
  };

  const addSkillToDraft = () => {
    const canonicalSkill = skillsCatalog.find((skill) => normalizeSkillName(skill.name) === normalizeSkillName(skillInput));
    if (canonicalSkill) {
      updateDraft('skills', [...draft.skills.filter((name) => normalizeSkillName(name) !== normalizeSkillName(canonicalSkill.name)), canonicalSkill.name]);
      setSkillInput('');
      return;
    }
    addSkill();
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

            <label className="create-profile-field">
              <span>Роль в команде *</span>
              <SelectField value={draft.role} onChange={(event) => updateDraft('role', event.target.value)}>
                <option value="">Выберите роль</option>
                {roles.map((role) => <option key={role.id} value={role.name}>{role.name}</option>)}
              </SelectField>
            </label>
            <p className="create-profile-role-help">Что означают роли?</p>

            <Accordion
              className="create-profile-accordion"
              title="Фото и описание профиля"
              open={openSections.about}
              onToggle={() => setOpenSections((current) => ({ ...current, about: !current.about }))}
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
              <label className="create-profile-field create-profile-photo-about">
                <span>О себе *</span>
                <textarea placeholder="Расскажите о себе и своих проектах" value={draft.about} onChange={(event) => updateDraft('about', event.target.value)} />
              </label>
            </Accordion>

            <small className="create-profile-required">* Обязательные поля</small>
            <button className="button button-primary create-profile-submit" type="button" onClick={() => setStep(2)}>
              Далее: навыки и образование
            </button>
          </div>
        ) : (
          <div className="create-profile-form__body">
            <div className="create-profile-field">
              <span>Навыки *</span>
              <ProfileSkillsInput skills={draft.skills} value={skillInput} onChange={setSkillInput} onAdd={addSkillToDraft} onRemove={removeSkill} />
              <Accordion
                className="create-profile-skills-accordion"
                title="Выбрать навыки"
                open={openSections.skills}
                onToggle={() => setOpenSections((current) => ({ ...current, skills: !current.skills }))}
              >
                <div className="create-profile-skill-options" aria-label="Готовые навыки">
                {skillsCatalog.map((skill) => (
                    <label className="create-profile-skill-option" key={skill.id}>
                      <input
                        type="checkbox"
                        checked={draft.skills.includes(skill.name)}
                        onChange={() => updateDraft('skills', draft.skills.includes(skill.name)
                          ? draft.skills.filter((currentSkill) => currentSkill !== skill.name)
                          : [...draft.skills, skill.name])}
                      />
                      <span>{skill.name}</span>
                    </label>
                  ))}
                </div>
              </Accordion>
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
            <label className="create-profile-field">
              <span>Формат работы</span>
              <SelectField value={workFormat} onChange={(event) => setWorkFormat(event.target.value as typeof workFormat)}>
                <option value="remote">Удалённо</option><option value="hybrid">Гибрид</option><option value="onsite">В офисе</option>
              </SelectField>
            </label>
            <label className="create-profile-field">
              <span>Видимость профиля</span>
              <SelectField value={visibility} onChange={(event) => setVisibility(event.target.value as typeof visibility)}>
                <option value="draft">Черновик</option><option value="published">Опубликован</option><option value="hidden">Скрыт</option>
              </SelectField>
            </label>

            <small className="create-profile-required">Дополнительные разделы необязательны</small>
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
