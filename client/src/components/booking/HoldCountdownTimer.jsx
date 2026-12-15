import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

function computeRemainingSeconds(holdExpiresAt) {
  if (!holdExpiresAt) return 0;
  const targetMs = new Date(holdExpiresAt).getTime();
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
}

export default function HoldCountdownTimer({ holdExpiresAt, onExpire }) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    computeRemainingSeconds(holdExpiresAt)
  );

  useEffect(() => {
    const initial = computeRemainingSeconds(holdExpiresAt);
    setSecondsLeft(initial);
    if (initial <= 0) {
      onExpire?.();
      return undefined;
    }

    let firedExpire = false;
    const timer = setInterval(() => {
      const next = computeRemainingSeconds(holdExpiresAt);
      setSecondsLeft(next);
      if (next <= 0 && !firedExpire) {
        firedExpire = true;
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [holdExpiresAt, onExpire]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const isExpired = secondsLeft <= 0;

  return (
    <div
      role="timer"
      aria-live="off"
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border font-mono text-mono-md tabular-nums ${
        isExpired
          ? 'bg-status-booked/15 text-status-booked border-status-booked/40'
          : secondsLeft <= 120
            ? 'bg-status-reserved/15 text-status-reserved border-status-reserved/50'
            : 'bg-champagne-gold/20 text-royal-navy border-champagne-gold'
      }`}
    >
      <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>
        {isExpired ? 'Hold Expired (00:00)' : `Hold Remaining: ${mins}:${secs}`}
      </span>
    </div>
  );
}
