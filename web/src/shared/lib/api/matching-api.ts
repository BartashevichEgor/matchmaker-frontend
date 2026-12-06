import { apiRequest } from '../api-client';

export type SwipeDecision = 'like' | 'pass';
export type MatchRead = {
  id: number;
  project_id: number;
  candidate_id: number;
  candidate_joined: boolean;
  candidate_can_join: boolean;
  created_at: string;
  room_key: string;
  project: { id: number; title: string; owner_id: number; kind: 'project' | 'company' };
  candidate: { user_id: number; display_name: string; headline: string | null; avatar_url: string | null };
};
export type SwipeRead = { decision: SwipeDecision; match: MatchRead | null };
export type NotificationRead = {
  id: number;
  type: 'match_created' | 'project_joined';
  payload: Record<string, number | string>;
  created_at: string;
  read_at: string | null;
};
export type UnreadCountRead = { unread_count: number };

export const NOTIFICATIONS_UPDATED_EVENT = 'matchmaker:notifications-updated';

export function swipeDeveloperToProject(projectId: number, decision: SwipeDecision, signal?: AbortSignal) {
  return apiRequest<SwipeRead>(`/projects/${projectId}/my-swipe`, { method: 'PUT', body: JSON.stringify({ decision }), signal });
}

export function swipeProjectToDeveloper(projectId: number, candidateId: number, decision: SwipeDecision, signal?: AbortSignal) {
  return apiRequest<SwipeRead>(`/projects/${projectId}/candidates/${candidateId}/swipe`, { method: 'PUT', body: JSON.stringify({ decision }), signal });
}

export function getMatches(offset = 0, limit = 20, signal?: AbortSignal) {
  const pageOffset = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const pageLimit = Number.isFinite(limit) ? Math.max(1, Math.min(Math.floor(limit), 100)) : 20;
  return apiRequest<MatchRead[]>(`/matches?offset=${pageOffset}&limit=${pageLimit}`, { signal });
}

export function getMatch(matchId: number, signal?: AbortSignal) {
  return apiRequest<MatchRead>(`/matches/${matchId}`, { signal });
}

export function joinMatch(matchId: number, signal?: AbortSignal) {
  return apiRequest<{ message: string }>(`/matches/${matchId}/join`, { method: 'POST', signal });
}

export function getNotifications(offset = 0, limit = 20, signal?: AbortSignal) {
  const pageOffset = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const pageLimit = Number.isFinite(limit) ? Math.max(1, Math.min(Math.floor(limit), 100)) : 20;
  return apiRequest<NotificationRead[]>(`/notifications?offset=${pageOffset}&limit=${pageLimit}`, { signal });
}

export function getUnreadCount(signal?: AbortSignal) {
  return apiRequest<UnreadCountRead>('/notifications/unread-count', { signal });
}

export function markNotificationRead(notificationId: number, signal?: AbortSignal) {
  return apiRequest<NotificationRead>(`/notifications/${notificationId}/read`, { method: 'PATCH', signal });
}

export function markAllNotificationsRead(signal?: AbortSignal) {
  return apiRequest<{ message: string }>('/notifications/read-all', { method: 'POST', signal });
}
