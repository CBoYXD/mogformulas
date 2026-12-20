import { lazy } from 'react';
import { ChartNoAxesColumn, Brain, Gem, IdCard } from 'lucide-react';
import type { Workspace } from '../../hooks/useWorkspace';
import { usePlayer } from '../../context/PlayerContext';
import { ProgressView } from './ProgressView';
import './area.css';

const MemoryView = lazy(() => import('../../features/memory/MemoryView'));
const CollectionView = lazy(() => import('../../features/collection/CollectionView'));
const ProfileView = lazy(() => import('../../features/profile/ProfileView'));
const links = [
  { page: undefined, title: 'Огляд', icon: ChartNoAxesColumn },
  { page: 'memory', title: 'Пам’ять', icon: Brain },
  { page: 'collection', title: 'Колекція', icon: Gem },
  { page: 'profile', title: 'Профіль', icon: IdCard },
] as const;

export function ProgressArea({ workspace }: { workspace: Workspace }) {
  const { srs, playerId, profile } = usePlayer();
  const { route, navigate, openCourse, inMatch, ask, launchReview, launchSession } = workspace;
  const page = route.topicId;
  const onAsk = inMatch ? undefined : ask;
  const openPassport = (id?: string) => navigate('progress', 'memory', id);
  return (
    <>
      <nav className="progress-nav" aria-label="Розділи прогресу">
        {links.map(({ page: next, title, icon: Icon }) => (
          <button
            type="button"
            key={title}
            onClick={() => navigate('progress', next)}
            aria-current={page === next ? 'page' : undefined}
          >
            <Icon size={17} />
            {title}
          </button>
        ))}
      </nav>
      {page === 'profile' ? (
        <ProfileView
          onAccount={() => workspace.showDialog('profile')}
          openMemory={() => openPassport()}
          openCollection={() => navigate('progress', 'collection')}
        />
      ) : page === 'collection' ? (
        <CollectionView
          open={openPassport}
          profile={() => navigate('progress', 'profile')}
          play={() => navigate('duels')}
        />
      ) : page === 'memory' ? (
        <MemoryView
          playerId={playerId}
          srs={srs}
          formulaId={route.formulaId}
          onPractice={(mode, id) => navigate('games', mode, id)}
          onPassport={openPassport}
          onCourse={openCourse}
          onAsk={onAsk}
        />
      ) : (
        <ProgressView
          srs={srs}
          playerId={playerId}
          uid={profile.isAuthenticated ? profile.uid : null}
          onlineRating={profile.onlineRatingPoints}
          onReview={launchReview}
          onCourse={openCourse}
          onAsk={onAsk}
          onPractice={(ids) => launchSession(ids)}
        />
      )}
    </>
  );
}
