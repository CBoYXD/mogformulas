import { useEffect, useState } from 'react';
import { editNote, readNote } from '../services/notes';

type Phase = 'loading' | 'editing' | 'saving' | 'saved' | 'failed';

export function useMnemonic(owner: string, id: string) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [value, setValue] = useState('');
  useEffect(() => {
    let active = true;
    void readNote(owner, id).then((note) => {
      if (active) {
        setValue(note);
        setPhase('editing');
      }
    });
    return () => {
      active = false;
    };
  }, [owner, id]);

  function edit(text: string) {
    setValue(text);
    setPhase('editing');
  }
  async function save() {
    setPhase('saving');
    const saved = await editNote(owner, id, value);
    if (saved) setValue(value.trim());
    setPhase(saved ? 'saved' : 'failed');
  }
  return { phase, value, edit, save, busy: phase === 'loading' || phase === 'saving' };
}
