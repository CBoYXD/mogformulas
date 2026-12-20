import { useEffect, useState } from 'react';
import { onOwnerChanged } from '../../../services/storage';

/** Unmount private views and sockets. Reconnecting automatically would replace the new player's socket. */
export function useTabSession() {
  const [changed, setChanged] = useState(false);
  useEffect(() => onOwnerChanged(() => setChanged(true)), []);
  return changed;
}
