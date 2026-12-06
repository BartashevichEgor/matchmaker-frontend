import { apiRequest } from '../api-client';

export type Onboarding = {
  mode: 'developer' | 'project';
  profile: { exists: boolean; complete: boolean; visibility: 'draft' | 'published' | 'hidden' | null };
  project: { exists: boolean; complete: boolean; visibility: 'draft' | 'published' | 'hidden' | null; status?: string | null };
  next_setup: 'profile' | 'project' | 'none';
  can_create_project: boolean;
};

export function getOnboarding(signal?: AbortSignal) { return apiRequest<Onboarding>('/onboarding', { signal }); }
