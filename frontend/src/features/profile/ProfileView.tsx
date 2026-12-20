import { usePlayer } from '../../context/PlayerContext';
import { useCollection } from '../collection/hooks/useCollection';
import { Showcase } from '../collection/components/Showcase';
import { StageStrip } from '../memory/components/StageStrip';
import { Identity } from './components/Identity';
import { Customizer } from './components/Customizer';
import '../memory/memory.css';
import '../collection/album.css';
import './profile.css';

interface Props {
  openCollection: () => void;
  openMemory: () => void;
  onAccount: () => void;
}

export default function ProfileView({ openCollection, openMemory, onAccount }: Props) {
  const { profile, appearance, appearanceSaved } = usePlayer();
  const { items, pins } = useCollection();
  return (
    <main className="ui-sheet mf-profile">
      <Identity
        profile={profile}
        style={appearance}
        pins={pins}
        counts={items.report.counts}
        onAccount={onAccount}
      />
      <section className="al-group">
        <div className="al-line">
          <h2>Моя вітрина</h2>
          <button type="button" className="ui-link" onClick={openCollection}>
            До колекції
          </button>
        </div>
        <Showcase pins={pins} open={openCollection} />
      </section>
      <section className="al-group">
        <div className="al-line">
          <h2>Майстерність формул</h2>
          <button type="button" className="ui-link" onClick={openMemory}>
            Карта знань
          </button>
        </div>
        <StageStrip counts={items.report.counts} />
      </section>
      <p className="al-tip">
        Оформлення й вітрина прив’язані до вашого акаунта й синхронізуються автоматично. Картка PNG
        містить позивний, титул, статистику та вибрані нагороди.
      </p>
      {!appearanceSaved && (
        <p role="alert">Сховище недоступне. Зміни діятимуть до перезавантаження сторінки.</p>
      )}
      <Customizer />
    </main>
  );
}
