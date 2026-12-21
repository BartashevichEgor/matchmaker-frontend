import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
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
  useLocale();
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
    if (step === 1 && formError.startsWith(tr('fill_in_the_required_about_field'))) aboutRef.current?.focus();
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
      }).catch(() => { if (!controller.signal.aborted) setPhotoError(tr('could_not_load_the_profile_photo')); });
      setWorkFormat(profile.work_format); setInterests(profile.interests);
      setBirthDate(profile.birth_date ?? '');
      updateDraft('firstName', profile.first_name); updateDraft('lastName', profile.last_name);
      updateDraft('about', profile.bio); updateDraft('experience', profile.experience);
      updateDraft('github', profile.github_url ?? ''); updateDraft('role', allRoleItems.find((item) => item.id === profile.role_id)?.name ?? '');
      setFormState('ready');
    }).catch((error: unknown) => { if (!controller.signal.aborted) { setFormError(error instanceof Error ? error.message : tr('could_not_load_the_profile')); setFormState('error'); } });
    return () => controller.abort();
  }, [retry]);

  const handlePhotoChange = (file?: File) => {
    if (!file) return;
    setPhotoError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError(tr('choose_a_jpeg_png_or_webp_image')); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError(tr('the_file_must_be_at_most_5_mb')); return;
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
      const message = error instanceof Error ? error.message : tr('could_not_load_the_photo');
      setPhotoError(message);
      throw new Error(message);
    } finally { setPhotoBusy(false); }
  };

  const handlePhotoDelete = async () => {
    setPhotoBusy(true); setPhotoError('');
    try { await deleteProfilePhoto(); updatePhotoUrl(undefined); }
    catch (error) { setPhotoError(error instanceof Error ? error.message : tr('could_not_delete_the_photo')); }
    finally { setPhotoBusy(false); }
  };

  const saveProfile = async () => {
    const role = roles.find((item) => item.name === draft.role);
    if (!draft.firstName.trim() || !draft.lastName.trim() || !draft.about.trim() || !role) {
      setStep(1);
      setFormError(!draft.about.trim()
        ? tr('fill_in_the_required_about_field_to_continue')
        : tr('enter_your_first_name_last_name_and_role_to_continue'));
      if (!draft.about.trim()) aboutRef.current?.focus();
      return;
    }
    if (!(selectedSkills.length + preservedSkillLevels.length)) {
      setFormError(tr('select_at_least_one_skill_from_the_catalog')); return;
    }
    setFormState('saving'); setFormError('');
    try {
      await updateProfile({ first_name: draft.firstName.trim(), last_name: draft.lastName.trim(), bio: draft.about.trim(), birth_date: birthDate || null, github_url: draft.github.trim() || null, experience: draft.experience.trim(), interests, role_id: role.id, visibility: 'published', work_format: workFormat, skills: [...preservedSkillLevels, ...selectedSkills.map((skill) => ({ skill_id: skill.id, level: 3 }))] });
      navigate('/profile');
    } catch (error) {
      setFormState('ready');
      setFormError(error instanceof ApiClientError && error.status === 409 ? tr('the_profile_conflicts_with_current_data_refresh_the_page') : error instanceof Error ? error.message : tr('could_not_save_the_profile'));
    }
  };

  const continueToSkills = () => {
    const role = roles.find((item) => item.name === draft.role);
    if (!draft.firstName.trim() || !draft.lastName.trim() || !role) {
      setFormError(tr('enter_your_first_name_last_name_and_role_to_continue')); return;
    }
    if (!draft.about.trim()) {
      setFormError(tr('fill_in_the_required_about_field_to_continue'));
      aboutRef.current?.focus();
      return;
    }
    setFormError('');
    setStep(2);
  };

  if (formState === 'loading') return <p role="status">{tr('loading_profile')}</p>;
  if (formState === 'error') return <section role="alert"><p>{localizeMessage(formError)}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button></section>;

  return (
    <section className="create-profile-page" aria-labelledby="create-profile-title">
      <form className="create-profile-form" onSubmit={(event) => event.preventDefault()}>
        <h1 id="create-profile-title">{tr('create_profile')}</h1>
        <p className="create-profile-form__step">{tr('step')} {step} {tr('of_2')} {step === 1 ? tr('basic_information') : tr('skills_and_education')}</p>
        <div className="create-profile-form__progress"><span className={step === 2 ? 'is-complete' : ''} /></div>

        {step === 1 ? (
          <div className="create-profile-form__body">
            <div className="create-profile-name-grid">
              <label className="create-profile-field">
                <span>{tr('first_name')}</span>
                <input placeholder={tr('your_first_name')} value={draft.firstName} onChange={(event) => updateDraft('firstName', event.target.value)} />
              </label>
              <label className="create-profile-field">
                <span>{tr('last_name')}</span>
                <input placeholder={tr('your_last_name')} value={draft.lastName} onChange={(event) => updateDraft('lastName', event.target.value)} />
              </label>
            </div>

            <div className="create-profile-field"><RolePicker value={roles.filter((role) => role.name === draft.role)} onChange={(items) => {
              const role = items[0];
              if (role) setRoles((current) => current.some((item) => item.id === role.id) ? current : [...current, role]);
              updateDraft('role', role?.name ?? '');
            }} multiple={false} label={tr('team_role')} allowCreate /></div>
            <label className="create-profile-field create-profile-photo-about">
              <span>{tr('about_required')}</span>
              <textarea ref={aboutRef} aria-required="true" placeholder={tr('tell_us_about_yourself_and_your_projects')} value={draft.about} onChange={(event) => updateDraft('about', event.target.value)} />
            </label>

            <Accordion
              className="create-profile-accordion"
              title={tr('profile_photo_optional')}
              open={photoOpen}
              onToggle={() => setPhotoOpen((open) => !open)}
            >
              <div className="create-profile-photo">
                <ProfileAvatar name={displayName || tr('your_profile')} src={photoUrl} className="create-profile-photo__avatar" />
                <span>
                  <strong>{photoUrl ? tr('profile_photo') : tr('add_a_profile_photo')}</strong>
                  <small>{tr('jpeg_png_or_webp_up_to_5_mb')}</small>
                  <label className="button button-secondary create-profile-photo__button">
                    {photoBusy ? tr('processing') : photoUrl ? tr('replace_photo') : tr('upload_photo')}
                    <input aria-label={tr('upload_profile_photo')} type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={(event) => { void handlePhotoChange(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                  </label>
                  {photoUrl ? <button className="create-profile-photo__remove" type="button" disabled={photoBusy} onClick={() => void handlePhotoDelete()}>{tr('delete_photo')}</button> : null}
                </span>
              </div>
              {photoError ? <p role="alert">{localizeMessage(photoError)}</p> : null}
            </Accordion>

            {pendingPhoto ? <ProfilePhotoCropper file={pendingPhoto} name={displayName || tr('your_profile')} onCancel={() => setPendingPhoto(undefined)} onConfirm={handlePhotoConfirm} /> : null}

            {formError ? <p role="alert">{localizeMessage(formError)}</p> : null}
            <small className="create-profile-required">{tr('required_fields')}</small>
            <button className="button button-primary create-profile-submit" type="button" onClick={continueToSkills}>
              {tr('next_skills_and_education')}
            </button>
          </div>
        ) : (
          <div className="create-profile-form__body">
            <div className="create-profile-field">
              <span>{tr('skills_required')}</span>
              <SkillPicker value={selectedSkills} onChange={updateSelectedSkills} multiple label={tr('search_and_add_skills')} allowCreate />
              {preservedSkillLevels.length ? <small>{tr('previously_saved_skills_will_also_be_kept')}</small> : null}
            </div>

            <label className="create-profile-field">
              <span>{tr('work_experience')}</span>
              <input placeholder={tr('academic_and_personal_projects')} value={draft.experience} onChange={(event) => updateDraft('experience', event.target.value)} />
            </label>
            <label className="create-profile-field">
              <span>{tr('date_of_birth')}</span>
              <input type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} />
            </label>
            <label className="create-profile-field">
              <span>{tr('interests')}</span>
              <textarea value={interests} maxLength={2000} onChange={(event) => setInterests(event.target.value)} />
            </label>
            <Accordion
              className="create-profile-accordion"
              title={tr('work_format')}
              open={workFormatOpen}
              onToggle={() => setWorkFormatOpen((open) => !open)}
            >
              <fieldset className="create-profile-choice-list" aria-label={tr('work_format')}>
                <legend>{tr('how_do_you_prefer_to_work')}</legend>
                <label><input type="radio" name="profile-work-format" value="remote" checked={workFormat === 'remote'} onChange={() => setWorkFormat('remote')} /> {tr('remote')}</label>
                <label><input type="radio" name="profile-work-format" value="hybrid" checked={workFormat === 'hybrid'} onChange={() => setWorkFormat('hybrid')} /> {tr('hybrid')}</label>
                <label><input type="radio" name="profile-work-format" value="onsite" checked={workFormat === 'onsite'} onChange={() => setWorkFormat('onsite')} /> {tr('on_site')}</label>
              </fieldset>
            </Accordion>
            <small className="create-profile-required">{tr('experience_date_of_birth_and_interests_are_optional')}</small>
            <div className="create-profile-actions">
              <button className="create-profile-back" type="button" onClick={() => setStep(1)}>{tr('back')}</button>
              <button className="button button-primary create-profile-submit" type="button" disabled={formState === 'saving'} onClick={() => void saveProfile()}>
                {formState === 'saving' ? tr('saving') : tr('save_profile')}
              </button>
            </div>
            {formError ? <p role="alert">{localizeMessage(formError)}</p> : null}
          </div>
        )}
      </form>
    </section>
  );
}
