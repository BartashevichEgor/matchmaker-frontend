import { apiRequest } from '../api-client';

export type CatalogItem = { id: number; name: string };
export type CardSkill = { skill_id: number; level: number };
export type ProjectSkill = { skill_id: number; weight: number };
export type ProjectStatus = 'open' | 'closed' | 'blocked';
export type PublicProfile = {
  user_id: number; username: string; first_name: string; last_name: string; bio: string;
  github_url: string | null; experience: string; interests: string; role_id: number | null;
  work_format: 'remote' | 'hybrid' | 'onsite'; skills: CardSkill[]; avatar_url?: string | null;
};
export type Profile = PublicProfile & {
  id: number; birth_date: string | null; visibility: 'draft' | 'published' | 'hidden'; has_photo: boolean;
};
export type Project = {
  id: number; owner_id: number; title: string; description: string; status: ProjectStatus;
  created_at: string; updated_at: string; skills: ProjectSkill[]; role_ids: number[];
  kind: 'project' | 'company'; work_format: 'remote' | 'hybrid' | 'onsite';
  commitment: 'full_time' | 'part_time' | 'flexible'; website_url: string | null;
  logo_url: string | null; visibility: 'draft' | 'published' | 'hidden';
};
export type ProjectScore = { project: Project; score: number; matched_skill_ids: number[] };
export type CandidateScore = { profile: PublicProfile; score: number; matched_skill_ids: number[] };
export type ProjectInput = Omit<Project, 'id' | 'owner_id' | 'status' | 'created_at' | 'updated_at'>;
export type ProfileInput = Pick<Profile, 'first_name' | 'last_name' | 'bio' | 'birth_date' | 'github_url' | 'experience' | 'interests' | 'role_id' | 'visibility' | 'work_format'> & { skills?: CardSkill[] };
export type ProfileFilters = { role_id?: number; skill_id?: number; work_format?: Profile['work_format']; offset?: number; limit?: number };
export type ProjectFilters = { role_id?: number; skill_id?: number; work_format?: Project['work_format']; kind?: Project['kind']; offset?: number; limit?: number };

function queryString(values: object) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value));
  return params.toString();
}

function pageParams(offset = 0, limit = 20) {
  return {
    offset: Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0,
    limit: Number.isFinite(limit) ? Math.max(1, Math.min(Math.floor(limit), 100)) : 20,
  };
}

export function getRoles(signal?: AbortSignal) { return apiRequest<CatalogItem[]>('/roles?offset=0&limit=100', { signal }); }
export function getRole(roleId: number, signal?: AbortSignal) { return apiRequest<CatalogItem>(`/roles/${roleId}`, { signal }); }
export function searchRoles(query: string, signal?: AbortSignal) {
  return apiRequest<CatalogItem[]>(`/roles?${queryString({ q: query.trim(), offset: 0, limit: 100 })}`, { signal });
}
export function createRole(name: string, signal?: AbortSignal) {
  return apiRequest<CatalogItem>('/roles', { method: 'POST', body: JSON.stringify({ name: name.trim() }), signal });
}
export function getSkills(signal?: AbortSignal) { return apiRequest<CatalogItem[]>('/skills?offset=0&limit=100', { signal }); }
export function searchSkills(query: string, signal?: AbortSignal) {
  return apiRequest<CatalogItem[]>(`/skills?${queryString({ q: query.trim(), offset: 0, limit: 100 })}`, { signal });
}
export function createSkill(name: string, signal?: AbortSignal) {
  return apiRequest<CatalogItem>('/skills', { method: 'POST', body: JSON.stringify({ name: name.trim() }), signal });
}
export function getProfile(signal?: AbortSignal) { return apiRequest<Profile>('/profiles/me', { signal }); }
export function getPublicProfile(userId: number, signal?: AbortSignal) { return apiRequest<PublicProfile>(`/profiles/${userId}`, { signal }); }
export function updateProfile(input: ProfileInput, signal?: AbortSignal) {
  return apiRequest<Profile>('/profiles/me', { method: 'PATCH', body: JSON.stringify(input), signal });
}
export function updateProfileSkills(skills: CardSkill[], signal?: AbortSignal) {
  return apiRequest<Profile>('/profiles/me/skills', { method: 'PUT', body: JSON.stringify({ skills }), signal });
}
export function getProfiles(filters: ProfileFilters = {}, signal?: AbortSignal) {
  return apiRequest<PublicProfile[]>(`/profiles?${queryString({ ...filters, ...pageParams(filters.offset, filters.limit) })}`, { signal });
}
export function getProjects(filters: ProjectFilters = {}, signal?: AbortSignal) {
  return apiRequest<Project[]>(`/projects?${queryString({ ...filters, ...pageParams(filters.offset, filters.limit) })}`, { signal });
}
export function getRecommendedProjects(filters: Pick<ProjectFilters, 'role_id' | 'skill_id' | 'work_format' | 'offset' | 'limit'> = {}, signal?: AbortSignal) {
  return apiRequest<ProjectScore[]>(`/recommendations/projects?${queryString({ ...filters, ...pageParams(filters.offset, filters.limit) })}`, { signal });
}
export function getRecommendedCandidates(projectId: number, filters: Pick<ProfileFilters, 'role_id' | 'skill_id' | 'work_format' | 'offset' | 'limit'> = {}, signal?: AbortSignal) {
  return apiRequest<CandidateScore[]>(`/projects/${projectId}/recommendations/candidates?${queryString({ ...filters, ...pageParams(filters.offset, filters.limit) })}`, { signal });
}
export function getMyProject(signal?: AbortSignal) { return apiRequest<Project | null>('/projects/mine', { signal }); }
export function getProject(projectId: number, signal?: AbortSignal) { return apiRequest<Project>(`/projects/${projectId}`, { signal }); }
export function createProject(input: ProjectInput, signal?: AbortSignal) {
  return apiRequest<Project>('/projects', { method: 'POST', body: JSON.stringify(input), signal });
}
export function updateProject(id: number, input: ProjectInput, signal?: AbortSignal) {
  return apiRequest<Project>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(input), signal });
}
export function setProjectStatus(id: number, status: Exclude<ProjectStatus, 'blocked'>, signal?: AbortSignal) {
  return apiRequest<Project>(`/projects/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }), signal });
}
