import { useEffect, useState } from 'react';

export function Timer({
  deadline,
  since,
  onExpire,
}: {
  deadline: number;
  since: number;
  onExpire: () => void;
}) {
  const [remaining, setRemaining] = useState(() => Math.max(0, deadline - Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = Math.max(0, deadline - Date.now());
      setRemaining(next);
      if (!next) {
        window.clearInterval(timer);
        onExpire();
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [deadline, onExpire]);
  return (
    <div className="pp-clock" data-urgent={remaining < 1500}>
      <progress aria-label="Залишок часу" max={deadline - since} value={remaining} />
      <strong role="timer">{Math.ceil(remaining / 1000)} с</strong>
    </div>
  );
}
