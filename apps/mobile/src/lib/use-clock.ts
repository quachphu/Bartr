import { useEffect, useState } from 'react';

/** Seconds until a moment, counted down on the screen. Zero when it is over. */
export function useSecondsUntil(moment: number): number {
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((moment - now) / 1000));
  const over = left === 0;

  useEffect(() => {
    if (over) return undefined;
    const clock = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(clock);
  }, [over, moment]);

  return left;
}

/** The value after the student stopped typing for a moment, so each letter is not a question. */
export function useSettled<Value>(value: Value, waitMs = 400): Value {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const wait = setTimeout(() => setSettled(value), waitMs);
    return () => clearTimeout(wait);
  }, [value, waitMs]);
  return settled;
}
