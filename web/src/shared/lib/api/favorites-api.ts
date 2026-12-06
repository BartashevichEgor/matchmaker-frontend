import { apiRequest } from '../api-client';
import type { Project, PublicProfile } from './cards-api';

export type FavoriteKind = 'profile' | 'project';
export function getFavorites<T extends FavoriteKind>(kind: T, offset = 0, limit = 20, signal?: AbortSignal) {
  const pageOffset = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const pageLimit = Number.isFinite(limit) ? Math.max(1, Math.min(Math.floor(limit), 100)) : 20;
  return apiRequest<(T extends 'profile' ? PublicProfile : Project)[]>(`/favorites?kind=${kind}&offset=${pageOffset}&limit=${pageLimit}`, { signal });
}
export function saveFavorite(kind: FavoriteKind, targetId: number, signal?: AbortSignal) {
  return apiRequest<void>(`/favorites/${kind}/${targetId}`, { method: 'PUT', signal });
}
export function removeFavorite(kind: FavoriteKind, targetId: number, signal?: AbortSignal) {
  return apiRequest<void>(`/favorites/${kind}/${targetId}`, { method: 'DELETE', signal });
}
