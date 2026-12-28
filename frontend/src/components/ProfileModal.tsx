import type React from 'react';
import { CheckCircle2, Cloud, CloudOff, LogIn, LogOut, RefreshCw, Trash2, User, X } from 'lucide-react';
import type { PlayerProfile, SrsMap, WorldMode } from '../types/curriculum';
import { ALL_FORMULAS } from '../data/formulas';
import { useProfileForm } from '../features/profile/hooks/useProfileForm';
import type { ProgressSyncState } from '../features/profile/hooks/useProgressSync';
import { ratingTier } from './battle/battlePresenter';
import { countsByStage } from '../features/memory/engine/report';
import { Modal } from './Modal';

function formatSyncTime(ts: number | null): string {
  if (!ts) return '';
  try {
    return new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' }).format(
      new Date(ts),
    );
  } catch {
    return '';
  }
}

interface ProfileModalProps {
  profile: PlayerProfile;
  selectedWorld: WorldMode;
  srs: SrsMap;
  onClose: () => void;
  onRename: (callsign: string) => void;
  onSignIn: () => void;
  onSignOut: () => Promise<void>;
  onAssistant?: () => void;
  onResetProgress: () => void;
  onCustomize?: () => void;
  progressSync?: ProgressSyncState;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  selectedWorld,
  srs,
  onClose,
  onRename,
  onSignIn,
  onSignOut,
  onAssistant,
  onResetProgress,
  onCustomize,
  progressSync,
}) => {
  const {
    confirmReset,
    setConfirmReset,
    handleReset,
    callsign,
    setCallsign,
    statusMsg,
    errorMsg,
    busy,
    handleSave,
    masteredCount,
  } = useProfileForm(profile, selectedWorld, srs, onRename, onResetProgress);
  const tier = ratingTier(profile.onlineRatingPoints);

  return (
    <Modal label="Профіль гравця" onClose={onClose} className="max-w-lg">
      <div className="flex items-center justify-between gap-3 border-b border-hair px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <User className="h-4 w-4 text-ink-2" aria-hidden="true" />
          <h2 className="ui-heading text-lg">Профіль гравця</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити профіль"
          className="ui-icon-btn"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 space-y-4 overflow-y-auto p-4 sm:p-6">
        {/* Online rating + mastery summary */}
        <dl className="ui-board">
          <div className="basis-40">
            <dt>Онлайн-рейтинг</dt>
            <dd>{profile.isAuthenticated ? profile.onlineRatingPoints : '—'}</dd>
          </div>
          <div className="basis-40">
            <dt>Ліга</dt>
            <dd>{profile.isAuthenticated ? tier.name : 'Гість'}</dd>
          </div>
          <div className="basis-40">
            <dt>Вивчено (80%+)</dt>
            <dd>
              {masteredCount}/{ALL_FORMULAS.length}
            </dd>
          </div>
          <div className="basis-40">
            <dt>Легенда</dt>
            <dd>
              {countsByStage(srs)[5]}/{ALL_FORMULAS.length}
            </dd>
          </div>
        </dl>
        {onCustomize && (
          <button type="button" onClick={onCustomize} className="ui-btn ui-btn-secondary w-full">
            Оформлення та вітрина
          </button>
        )}

        {/* Account card */}
        <div className="ui-card bg-well p-4">
          {profile.isAuthenticated ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="text-sm font-semibold text-good">Ви увійшли в акаунт</div>
                  <div className="mt-1 text-sm text-pretty text-ink-2">
                    На рейтинг впливають лише залікові дуелі. Тренувальні кімнати та матчі з ботами
                    не змінюють Elo.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="ui-btn ui-btn-secondary shrink-0"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Вийти
                </button>
              </div>
              {progressSync && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-2.5 text-xs">
                  <span
                    className={
                      'inline-flex items-center gap-1.5 font-medium ' +
                      (progressSync.status === 'offline' || progressSync.dirty
                        ? 'text-warn'
                        : progressSync.status === 'synced'
                          ? 'text-good'
                          : 'text-ink-2')
                    }
                  >
                    {progressSync.status === 'offline' || (progressSync.dirty && progressSync.status !== 'syncing') ? (
                      <>
                        <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Збережено локально · очікує мережі
                      </>
                    ) : progressSync.status === 'syncing' ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                        Синхронізація прогресу…
                      </>
                    ) : (
                      <>
                        <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Прогрес прив’язано до акаунта
                        {progressSync.lastSyncedAt
                          ? ` · ${formatSyncTime(progressSync.lastSyncedAt)}`
                          : ''}
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={progressSync.status === 'syncing'}
                    onClick={() => void progressSync.syncNow()}
                    className="ui-link text-xs font-semibold"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Оновити
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-semibold">Вхід в акаунт</div>
                <div className="mt-1 text-sm text-pretty text-ink-2">
                  Вивчення формул працює локально. Увійдіть, щоб змагатися в дуелях та підніматися в
                  рейтингу.
                </div>
              </div>
              <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold shrink-0">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Увійти
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <div role="alert" className="ui-alert px-3 py-2 text-sm font-semibold">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div
            role="status"
            className="ui-notice flex items-center gap-2 px-3 py-2 text-sm font-semibold"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-good" aria-hidden="true" />
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="profile-callsign" className="mb-1.5 block text-sm font-medium text-ink-2">
              Позивний (відображається в таблиці рейтингу та дуелях)
            </label>
            <input
              id="profile-callsign"
              type="text"
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              maxLength={24}
              required
              className="ui-input"
            />
          </div>

          <button type="submit" disabled={busy} className="ui-btn ui-btn-secondary w-full">
            {busy ? 'Збереження...' : 'Зберегти позивний'}
          </button>
        </form>

        {onAssistant && (
          <button type="button" onClick={onAssistant} className="ui-btn ui-btn-secondary w-full">
            Налаштувати ШІ-помічника
          </button>
        )}
        <div className="border-t border-hair pt-2">
          {!confirmReset ? (
            <button type="button" onClick={() => setConfirmReset(true)} className="ui-link text-sm">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {profile.isAuthenticated ? 'Скинути прогрес' : 'Скинути локальний прогрес'}
            </button>
          ) : (
            <div className="ui-alert flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="font-semibold">
                {profile.isAuthenticated
                  ? 'Скинути формули, помилки, план, курси та досягнення на цьому пристрої й в акаунті?'
                  : 'Скинути формули, помилки, план, курси та ігрові досягнення на цьому пристрої?'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="ui-btn ui-btn-secondary"
                >
                  Ні
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="ui-btn ui-btn-danger"
                >
                  Так, скинути
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
