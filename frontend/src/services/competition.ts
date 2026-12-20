import type {
  Comparison,
  DuelHistoryDetail,
  DuelHistoryList,
  FriendList,
  RoomCatalog,
} from '../types/competition';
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
    friends: (signal: AbortSignal) => read<FriendList>('/friends', signal),
    compare: (signal: AbortSignal, uid: string) => read<Comparison>(peerPath(uid), signal),
    invite: (username: string) => write('POST', '/friends', { username }),
    accept: (uid: string) => write('POST', peerPath(uid) + '/accept'),
    remove: (uid: string) => write('DELETE', peerPath(uid)),
    catalog: (signal: AbortSignal) => read<RoomCatalog>('/catalog', signal),
    shareWeaknesses: (formulaIds: string[]) => write('PUT', '/weaknesses', { formulaIds }),
    history: (signal: AbortSignal) => read<DuelHistoryList>('/history', signal),
    historyDetail: (signal: AbortSignal, id: string) =>
      read<DuelHistoryDetail>('/history/' + encodeURIComponent(id), signal),
  };
}
