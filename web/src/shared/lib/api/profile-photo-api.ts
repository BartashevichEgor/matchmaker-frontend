import { apiBlobRequest, apiRequest } from '../api-client';
import { API_BASE_URL } from '../auth/api-auth-service';

export type ProfilePhotoStatus = { has_photo: boolean };

export function getOwnProfilePhoto() {
  return apiBlobRequest('/profiles/me/avatar');
}

export function uploadProfilePhoto(file: File) {
  const body = new FormData();
  body.append('file', file);
  return apiRequest<ProfilePhotoStatus>('/profiles/me/avatar', { method: 'PUT', body });
}

export function deleteProfilePhoto() {
  return apiRequest<ProfilePhotoStatus>('/profiles/me/avatar', { method: 'DELETE' });
}

export function publicProfilePhotoUrl(path: string | null | undefined) {
  return path ? `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}` : undefined;
}
