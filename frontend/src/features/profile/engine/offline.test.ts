import { strict as assert } from 'node:assert';
import test from 'node:test';
import type { OfflineSyncItem, PlayerAccount, PlayerProfile } from '../../../types/curriculum';
import { accountPatch, localResult, mergeResults, offlineStatsPatch } from './offline';

const item: OfflineSyncItem = {
  id: 'same',
  timestamp: 77,
  synced: false,
  score: 5,
  correctCount: 1,
  totalCount: 3,
  bestStreak: 1,
  world: 'classic',
  sessionType: 'training',
};

test('either durable copy can confirm a result without swallowing its unsent neighbor', () => {
  const fresh = { ...item, id: 'new' };
  const old = { ...item, id: 'older' };
  const saved = { ...item, synced: true };
  for (const [local, backup] of [
    [[item], [saved]],
    [[saved], [item]],
  ]) {
    assert.deepEqual(mergeResults(null, [old, ...local], [...backup, fresh]), [old, saved, fresh]);
  }
  assert.deepEqual(mergeResults(null), []);
  assert.deepEqual(mergeResults([{ ...item, id: '' }]), []);
  assert.equal(item.synced, false);
});

test('a local session and the account refresh preserve the distinct offline and online ledgers', () => {
  const account: PlayerAccount = {
    uid: 'aa',
    username: 'aqua',
    callsign: 'Ольга',
    preferredWorld: 'classic',
    studiedCount: 10,
    masteredCount: 7,
    offline: {
      totalScore: 23,
      bestScore: 20,
      gamesPlayed: 3,
      totalCorrect: 4,
      totalAnswered: 7,
      bestStreak: 2,
    },
    online: { ratingPoints: 1082, totalOnlineScore: 800, matchesPlayed: 2, wins: 1 },
  };
  const profile = { ...accountPatch(account), createdAt: 24 } as PlayerProfile;
  assert.equal(profile.preferredWorld, 'classic');
  assert.equal(accountPatch({ ...account, preferredWorld: 'tower' }).preferredWorld, undefined);
  assert.deepEqual(profile.syncedCounts, { studiedCount: 10, masteredCount: 7 });
  const played = localResult(profile, {
    world: 'classic',
    sessionType: 'training',
    totalScore: 8,
    answeredCount: 6,
    correctCount: 4,
    bestStreak: 4,
  });
  assert.equal(played.offlineTotalScore, 31);
  assert.equal(played.offlineTotalAnswered, 13);
  assert.equal(played.offlineTotalCorrect, 8);
  assert.equal(played.offlineGamesPlayed, 4);
  assert.equal(played.offlineBestStreak, 4);
  assert.equal(played.offlineBestScore, 20);
  assert.equal(played.uid, 'aa');
  assert.equal(played.onlineRatingPoints, 1082);
  assert.equal(played.onlineTotalScore, 800);
  assert.equal(played.onlineMatchesPlayed, 2);
  assert.equal(played.onlineWins, 1);
  assert.deepEqual({ ...played, ...offlineStatsPatch(account.offline) }, profile);
});
