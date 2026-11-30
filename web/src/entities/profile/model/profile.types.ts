export type ProfileDraft = {
  firstName: string;
  lastName: string;
  role: string;
  about: string;
  skills: string[];
  experience: string;
  github: string;
};

export const emptyProfileDraft: ProfileDraft = {
  firstName: '',
  lastName: '',
  role: '',
  about: '',
  skills: [],
  experience: '',
  github: '',
};

export function getProfileDisplayName(draft: Pick<ProfileDraft, 'firstName' | 'lastName'>) {
  return [draft.firstName.trim(), draft.lastName.trim()].filter(Boolean).join(' ');
}
