import { useState } from 'react';
import type { BattleActions } from '../engine/commands';

const ROOM_CODE_MAX = 6;
export function JoinRoom({ live, join }: { live: boolean; join: BattleActions['joinRoom'] }) {
  const [code, setCode] = useState('');
  return (
    <form
      className="flex flex-col gap-2 border-t border-hair pt-3 @min-[20rem]:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = code.trim();
        if (trimmed.length === ROOM_CODE_MAX && live) join(trimmed);
      }}
    >
      <label className="min-w-0 flex-1">
        <span className="ui-label mb-1 block">Код кімнати від друга</span>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase().slice(0, ROOM_CODE_MAX))}
          maxLength={ROOM_CODE_MAX}
          autoComplete="off"
          spellCheck={false}
          placeholder="AB2CDE"
          className="ui-input font-mono tracking-widest uppercase"
        />
      </label>
      <button
        type="submit"
        disabled={!live || code.trim().length !== ROOM_CODE_MAX}
        className="ui-btn ui-btn-secondary self-end"
      >
        Приєднатися
      </button>
    </form>
  );
}
