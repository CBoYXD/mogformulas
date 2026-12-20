import { cardStore } from './cardStore';

export const NOTE_MAX = 640;
const notes = cardStore('mogformulas.mnemonics.v1', (value) =>
  typeof value === 'string' ? value.slice(0, NOTE_MAX) : undefined,
);

export async function readNote(playerId: string, id: string) {
  return (await notes.get(playerId, id)) ?? '';
}

export function editNote(playerId: string, id: string, value: string) {
  return notes.change(playerId, id, () => value.trim().slice(0, NOTE_MAX) || undefined);
}

export const clearNotes = notes.clear;
