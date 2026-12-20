import React from 'react';
import {
  ChartNoAxesCombined,
  Flame,
  GraduationCap,
  MessageCircleQuestion,
  Moon,
  Sun,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { Avatar } from '../features/profile/components/Avatar';
import type { Appearance } from '../features/profile/engine/appearance';
import { APP_NAME } from '../brand';
import type { PlayerProfile } from '../types/curriculum';
import { primarySection, type ActiveTab, type PrimarySection } from '../navigation';
import { ratingTier } from './battle/battlePresenter';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: PlayerProfile;
  appearance?: Appearance;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAssistant?: () => void;
  onOpenProfile: () => void;
  onSignIn: () => void;
  isOffline: boolean;
  streak?: number;
}

const NAV_ITEMS: Array<{
  section: PrimarySection;
  target: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
}> = [
  { section: 'play', target: 'duels', label: 'Грати', icon: Swords },
  { section: 'learn', target: 'courses', label: 'Навчання', icon: GraduationCap },
  { section: 'leaderboard', target: 'leaderboard', label: 'Рейтинг', icon: Trophy },
  { section: 'friends', target: 'friends', label: 'Друзі', icon: Users },
  { section: 'progress', target: 'progress', label: 'Прогрес', icon: ChartNoAxesCombined },
];

function pluralDays(n: number): string {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${n} днів`;
  if (mod10 === 1) return `${n} день`;
  if (mod10 >= 2 && mod10 <= 4) return `${n} дні`;
  return `${n} днів`;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  profile,
  appearance,
  theme,
  onToggleTheme,
  soundEnabled,
  onToggleSound,
  onAssistant,
  onOpenProfile,
  onSignIn,
  isOffline,
  streak = 0,
}) => {
  const tier = ratingTier(profile.onlineRatingPoints);
  const section = primarySection(activeTab);

  return (
    <>
      {/* Desktop Chess.com-style left sidebar */}
      <aside className="chess-sidebar" aria-label="Бічна панель">
        <div className="chess-sidebar-top">
          <button
            type="button"
            onClick={() => onSelectTab('duels')}
            className="chess-brand"
            aria-label={APP_NAME}
          >
            <img src="/icon.svg" width="32" height="32" className="ui-brand-mark" alt="" />
            <span className="ui-brand-name">{APP_NAME}</span>
          </button>

          <nav aria-label="Головна навігація" className="chess-side-nav">
            {NAV_ITEMS.map(({ section: key, target, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                data-testid={`nav-tab-${key}`}
                onClick={() => onSelectTab(target)}
                aria-current={section === key ? 'page' : undefined}
                className="chess-side-link"
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="chess-sidebar-foot">
          {streak > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('progress')}
              title={`Серія занять: ${pluralDays(streak)}`}
              className="flex w-full items-center justify-between rounded-[var(--ui-radius)] border border-mark/30 bg-mark/10 px-3 py-1.5 text-xs font-semibold text-mark transition hover:bg-mark/15"
            >
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                Серія днів
              </span>
              <span className="font-mono text-sm tabular-nums">{streak}</span>
            </button>
          )}
          {isOffline && (
            <span
              title="Офлайн-режим: навчання працює локально"
              data-testid="offline-badge"
              className="ui-tag mb-1 min-h-7 w-fit shrink-0 text-ink-2"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Офлайн
            </span>
          )}

          <div className="chess-utility-row">
            {onAssistant && (
              <button
                type="button"
                aria-label="Помічник"
                title="Помічник"
                className="chess-util-btn"
                onClick={onAssistant}
              >
                <MessageCircleQuestion className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-pressed={theme === 'light'}
              aria-label={theme === 'light' ? 'Увімкнути темну тему' : 'Увімкнути світлу тему'}
              title={theme === 'light' ? 'Темна тема' : 'Світла тема'}
              className="chess-util-btn"
            >
              {theme === 'light' ? (
                <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук'}
              title={soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук'}
              className="chess-util-btn"
            >
              {soundEnabled ? (
                <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>

          {!profile.isAuthenticated && (
            <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold w-full">
              Увійти
            </button>
          )}

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль гравця"
            className="chess-profile-card"
          >
            <Avatar avatar={appearance?.avatar} frame={appearance?.frame} small />
            <span className="min-w-0 flex-1 text-left leading-tight">
              <span className="block truncate text-[0.84rem] font-semibold text-ink">
                {profile.isAuthenticated ? profile.callsign : 'Гість'}
              </span>
              <span className="mt-0.5 block truncate text-[0.74rem] text-ink-2 tabular-nums">
                {profile.isAuthenticated ? (
                  <>
                    {tier.name} · <span className="text-mark">{profile.onlineRatingPoints}</span>
                  </>
                ) : (
                  'Без рейтингу'
                )}
              </span>
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile minimal top bar */}
      <header className="chess-mobile-top">
        <button
          type="button"
          onClick={() => onSelectTab('duels')}
          className="ui-brand"
          aria-label={APP_NAME}
        >
          <img src="/icon.svg" width="26" height="26" className="ui-brand-mark" alt="" />
          <span className="ui-brand-name">{APP_NAME}</span>
        </button>

        <div className="chess-mobile-actions">
          {streak > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('progress')}
              aria-label={`Серія занять: ${pluralDays(streak)}`}
              className="inline-flex items-center gap-1 rounded-[var(--ui-radius-sm)] border border-mark/30 bg-mark/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-mark tabular-nums"
            >
              <Flame className="h-3 w-3" aria-hidden="true" />
              {streak}
            </button>
          )}
          {isOffline && (
            <span
              title="Офлайн-режим: навчання працює локально"
              className="ui-tag min-h-7 shrink-0 text-ink-2"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">Офлайн</span>
            </span>
          )}
          {onAssistant && (
            <button
              type="button"
              aria-label="Помічник"
              className="chess-util-btn"
              onClick={onAssistant}
            >
              <MessageCircleQuestion className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === 'light'}
            aria-label={theme === 'light' ? 'Увімкнути темну тему' : 'Увімкнути світлу тему'}
            className="chess-util-btn"
          >
            {theme === 'light' ? (
              <Moon className="h-[17px] w-[17px]" aria-hidden="true" />
            ) : (
              <Sun className="h-[17px] w-[17px]" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук'}
            className="chess-util-btn"
          >
            {soundEnabled ? (
              <Volume2 className="h-[17px] w-[17px]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-[17px] w-[17px]" aria-hidden="true" />
            )}
          </button>
          {!profile.isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="ui-btn ui-btn-gold ui-btn-sm shrink-0"
            >
              Увійти
            </button>
          )}
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль гравця"
            className="ml-0.5 shrink-0 rounded-full p-0.5"
          >
            <Avatar avatar={appearance?.avatar} frame={appearance?.frame} small />
          </button>
        </div>
      </header>

      {/* Mobile fixed bottom navigation (5 Chess.com tabs) */}
      <nav aria-label="Мобільна навігація" className="chess-mobile-bottom">
        {NAV_ITEMS.map(({ section: key, target, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onSelectTab(target)}
            aria-current={section === key ? 'page' : undefined}
            className="chess-bottom-link"
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
};
