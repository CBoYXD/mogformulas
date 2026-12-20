import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { DuelsHub } from './DuelsHub';
import type { BattleActions } from '../hooks/useBattleSocket';
import type { PlayerProfile } from '../types/curriculum';

const noop = () => {};
const actions: BattleActions = {
  queueJoin: noop,
  queueLeave: noop,
  createRoom: noop,
  joinRoom: noop,
  switchTeam: noop,
  setReady: noop,
  leaveRoom: noop,
  requestHint: noop,
  submitAnswer: noop,
  retrySettlement: noop,
};

const guest: PlayerProfile = {
  id: 'guest',
  callsign: 'Гість',
  isAuthenticated: false,
  offlineTotalScore: 0,
  offlineBestScore: 0,
  offlineGamesPlayed: 0,
  offlineTotalCorrect: 0,
  offlineTotalAnswered: 0,
  offlineBestStreak: 0,
  onlineRatingPoints: 1000,
  onlineTotalScore: 0,
  onlineWins: 0,
  onlineMatchesPlayed: 0,
  createdAt: 0,
};

test('DuelsHub separates Ranked duels from Unranked bots cleanly', () => {
  const rankedHtml = renderToStaticMarkup(
    <DuelsHub
      page="play"
      selectedWorld="classic"
      onSelectWorld={noop}
      onOpenTutorial={noop}
      onPlayBot={noop}
      profile={guest}
      connection="idle"
      queue={null}
      queueNotice={null}
      syncedAt={0}
      error={null}
      actions={actions}
      onSignIn={noop}
    />,
  );
  assert.match(rankedHtml, /data-testid="duel-format-blitz"/);
  assert.match(rankedHtml, /data-testid="duel-format-duel"/);
  assert.match(rankedHtml, /data-testid="duel-format-battle"/);
  assert.match(rankedHtml, /data-testid="duel-page-online"/);
  assert.match(rankedHtml, /data-testid="duel-page-unranked"/);
  assert.match(rankedHtml, /data-testid="duel-page-friend"/);
  assert.match(rankedHtml, /data-testid="duel-page-history"/);
  assert.doesNotMatch(rankedHtml, /data-testid="play-bot-btn"|bot-card-newton/);

  const unrankedHtml = renderToStaticMarkup(
    <DuelsHub
      page="unranked"
      selectedWorld="classic"
      onSelectWorld={noop}
      onOpenTutorial={noop}
      onPlayBot={noop}
      profile={guest}
      connection="idle"
      queue={null}
      queueNotice={null}
      syncedAt={0}
      error={null}
      actions={actions}
      onSignIn={noop}
    />,
  );
  assert.match(unrankedHtml, /data-testid="bot-card-timi"/);
  assert.match(unrankedHtml, /data-testid="bot-card-newton"/);
  assert.match(unrankedHtml, /data-testid="play-bot-btn"/);
  assert.doesNotMatch(unrankedHtml, /<canvas/);
});
