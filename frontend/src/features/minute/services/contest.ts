import { request, accountGuard } from '../../../services/api';
import type { MinuteState, MinuteBoard } from '../types';

const path = '/ratings/minute';
export const minuteBoard = (signal: AbortSignal) =>
  request<MinuteBoard>(path + '/board', { signal, cache: 'no-store' });
export const loadAttempt = (uid: string, signal: AbortSignal) =>
  request<MinuteState | null>(path, { headers: accountGuard(uid), signal, cache: 'no-store' });
export const startAttempt = (uid: string, signal: AbortSignal) =>
  request<MinuteState>(path + '/start', { method: 'POST', headers: accountGuard(uid), signal });
export const submitPick = (uid: string, signal: AbortSignal, state: MinuteState, choice: number) =>
  request<MinuteState>(path + '/answer', {
    method: 'POST',
    headers: accountGuard(uid),
    signal,
    body: JSON.stringify({ day: state.day, index: state.answered, choice }),
  });
