import type { Comparison, FriendList, Recording, RoomCatalog, Season } from '../types/competition';
import { accountGuard, request } from './api';

const prefix = '/competition';
export function createCompetitionClient(owner?: string | null) {
  const headers = accountGuard(owner);
  const read = <T>(url: string, signal: AbortSignal) =>
    request<T>(prefix + url, { headers, signal, cache: 'no-store' });
  const write = (method: 'POST' | 'PUT' | 'DELETE', url: string, data?: unknown) =>
    request<void>(prefix + url, {
      headers,
      method,
      body: data === undefined ? undefined : JSON.stringify(data),
    });

  const peerPath = (uid: string) => '/friends/' + encodeURIComponent(uid);

  return {
    season: (signal: AbortSignal, month?: string) =>
      read<Season>('/season' + (month ? '?month=' + encodeURIComponent(month) : ''), signal),
    friends: (signal: AbortSignal) => read<FriendList>('/friends', signal),
    compare: (signal: AbortSignal, uid: string) => read<Comparison>(peerPath(uid), signal),
    invite: (username: string) => write('POST', '/friends', { username }),
    accept: (uid: string) => write('POST', peerPath(uid) + '/accept'),
    remove: (uid: string) => write('DELETE', peerPath(uid)),
    catalog: (signal: AbortSignal) => read<RoomCatalog>('/catalog', signal),
    shareWeaknesses: (formulaIds: string[]) => write('PUT', '/weaknesses', { formulaIds }),
    recordings: (signal: AbortSignal) => read<{ recordings: Recording[] }>('/recordings', signal),
    shareRecording: (id: string, shared: boolean) =>
      write('PUT', '/recordings/' + encodeURIComponent(id), { shared }),
  };
}
