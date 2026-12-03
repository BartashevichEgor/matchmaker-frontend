import { useState } from 'react';
import { emptyProfileDraft, type ProfileDraft } from '../../../entities/profile/model/profile.types';

export function useProfileDraft() {
  const [draft, setDraft] = useState<ProfileDraft>(emptyProfileDraft);

  const updateDraft = <Field extends keyof ProfileDraft>(field: Field, value: ProfileDraft[Field]) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  return {
    draft,
    setDraft,
    updateDraft,
  };
}
