import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronRight,
  Flame,
  Gamepad2,
  GraduationCap,
  LibraryBig,
  Moon,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { useSlidingNav } from '../hooks/useSlidingNav';
import { Avatar } from '../features/profile/components/Avatar';
import type { Appearance } from '../features/profile/engine/appearance';
import { APP_NAME } from '../brand';
import type { PlayerProfile } from '../types/curriculum';
import { primarySection, type ActiveTab } from '../navigation';
import { ratingTier } from './battle/battlePresenter';
import './navigation.css';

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

const tabs: Record<ActiveTab, [label: string, icon: LucideIcon]> = {
  courses: ['Курси', GraduationCap],
  curriculum: ['Довідник', BookOpen],
  games: ['Тренування', Gamepad2],
  progress: ['Прогрес', ChartNoAxesCombined],
  duels: ['Грати', Swords],
  leaderboard: ['Рейтинг', Trophy],
  friends: ['Друзі', Users],
};
const learning = ['courses', 'curriculum', 'games'] as const;
const compete = ['duels', 'leaderboard', 'friends'] as const;
type NavigationProps = Pick<TopNavProps, 'activeTab' | 'onSelectTab'>;

export function LearnNav({ activeTab, onSelectTab }: NavigationProps) {
  const learnNav = useSlidingNav(activeTab);
  return (
    <nav ref={learnNav} aria-label="Розділи навчання" className="learn-subnav">
      {learning.map((id) => {
        const [label, Icon] = tabs[id];
        return (
          <button
            key={id}
            type="button"
            data-testid={'learn-tab-' + id}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => onSelectTab(id)}
          >
            <span className="nav-marker" aria-hidden="true" />
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </nav>
  );
}

function pluralDays(n: number) {
  const plural = new Intl.PluralRules('uk').select(n);
  return n + (plural === 'one' ? ' день' : plural === 'few' ? ' дні' : ' днів');
}

export function TopNav({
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
}: TopNavProps) {
  const tier = ratingTier(profile.onlineRatingPoints);
  const section = primarySection(activeTab);
  const railNav = useSlidingNav(activeTab);
  const mobileNav = useSlidingNav(section);
  const light = theme === 'light';
  const themeAction = light ? 'Увімкнути темну тему' : 'Увімкнути світлу тему';
  const soundAction = soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук';
  const navLink = (id: ActiveTab) => {
    const [label, Icon] = tabs[id];
    const key = primarySection(id);
    return (
      <button
        key={id}
        type="button"
        className="rail-link"
        data-testid={key === 'learn' && id !== 'courses' ? 'rail-' + id : 'nav-tab-' + key}
        aria-current={activeTab === id ? 'page' : undefined}
        onClick={() => onSelectTab(id)}
      >
        <span className="nav-marker" aria-hidden="true" />
        <Icon size={20} aria-hidden="true" />
        {label}
        {id === 'progress' && streak > 0 && (
          <span
            className="rail-streak"
            title={'Серія занять · ' + pluralDays(streak)}
            aria-hidden="true"
          >
            <Flame size={16} />
            {streak}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      <header className="app-rail">
        <button
          type="button"
          onClick={() => onSelectTab('courses')}
          className="rail-brand"
          aria-label={APP_NAME}
        >
          <img src="/icon.svg" width="35" height="35" alt="" />
          <span>{APP_NAME}</span>
        </button>
        <nav ref={railNav} className="rail-nav" aria-label="Головна навігація">
          <h2>Навчання</h2>
          {learning.map(navLink)}
          {navLink('progress')}
          <h2>Змагання</h2>
          {compete.map(navLink)}
        </nav>

        {isOffline && (
          <span
            title="Офлайн-режим · навчання працює локально"
            data-testid="offline-badge"
            className="rail-offline"
          >
            <WifiOff size={17} />
            <span>Офлайн</span>
          </span>
        )}
        {onAssistant && (
          <button
            type="button"
            aria-label="Помічник"
            title="Помічник"
            className="rail-ask"
            onClick={onAssistant}
          >
            <Sparkles size={19} aria-hidden="true" />
            <span>Помічник</span>
            <svg aria-hidden="true" viewBox="0 0 96 70" className="rail-orbit" fill="none">
              <g transform="translate(53 36) rotate(-40)">
                {Array.from({ length: 11 }, (_, i) => (
                  <ellipse
                    key={i}
                    rx={35}
                    ry={10}
                    transform={'rotate(' + i * 13 + ')'}
                    stroke="currentColor"
                    strokeWidth=".8"
                    opacity={1 - i * 0.075}
                  />
                ))}
              </g>
              <circle cx="79" cy="13" r="2.8" fill="currentColor" />
            </svg>
          </button>
        )}
        <div className="rail-tools">
          <button
            type="button"
            data-testid="theme-toggle-btn"
            title={themeAction}
            onClick={onToggleTheme}
          >
            {light ? <Moon size={19} /> : <Sun size={19} />}
            <span>{light ? 'Темна' : 'Світла'}</span>
            <span className="sr-only">{themeAction}</span>
          </button>
          <button type="button" title={soundAction} onClick={onToggleSound}>
            {soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
            <span>{soundEnabled ? 'Звук' : 'Тихо'}</span>
            <span className="sr-only">{soundAction}</span>
          </button>
        </div>
        {!profile.isAuthenticated && (
          <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold rail-login">
            Увійти
          </button>
        )}
        <div className="rail-profile">
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль гравця"
            aria-describedby="rail-player-summary"
          >
            <Avatar avatar={appearance?.avatar} frame={appearance?.frame} small />
          </button>
          <span className="rail-player" id="rail-player-summary">
            <strong>{profile.isAuthenticated ? profile.callsign : 'Гість'}</strong>
            <small>
              {profile.isAuthenticated ? (
                <>
                  {tier.name} · <span className="text-mark">{profile.onlineRatingPoints}</span>
                </>
              ) : (
                'Без рейтингу'
              )}
            </small>
          </span>
          <ChevronRight size={17} />
        </div>
      </header>
      <nav ref={mobileNav} aria-label="Мобільна навігація" className="mobile-nav">
        {(['courses', ...compete, 'progress'] as const).map((id) => {
          const [label, Icon] = id === 'courses' ? (['Навчання', LibraryBig] as const) : tabs[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={section === primarySection(id) ? 'page' : undefined}
            >
              <span className="nav-marker" aria-hidden="true" />
              <Icon size={21} aria-hidden="true" />
              {label}
              {id === 'progress' && streak > 0 && (
                <span className="mobile-streak" aria-label={'Серія занять · ' + pluralDays(streak)}>
                  {streak}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
