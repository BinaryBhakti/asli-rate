// Stops one visitor, or a sudden crowd, from using up the Sarvam credits.
// shortcut: counts live in this server's memory, so each server instance counts alone; use a shared store if traffic grows.
const MINUTE = 60_000, DAY = 86_400_000;
export const LIMITS = { minute: 12, day: 120, everyone: 800 };

// Each kind of use has its own count: { minute, day } for one visitor, { everyone } for the whole day.
// null = go ahead, 'busy' = wait a minute, 'limit' = done for today. The address is kept only in memory, and only for the day.
export function counter({ minute, day: perDay, everyone }) {
  let visitors = new Map(), total = 0, today = 0;
  return (request, now = Date.now()) => {
    const day = Math.floor(now / DAY);
    if (day !== today) { visitors = new Map(); total = 0; today = day; }
    const who = request.headers.get('x-real-ip') ?? 'local';
    const v = visitors.get(who) ?? { day: 0, minute: 0, since: now };
    visitors.set(who, v);
    if (now - v.since >= MINUTE) { v.since = now; v.minute = 0; }
    if (total >= everyone || v.day >= perDay) return 'limit';
    if (v.minute >= minute) return 'busy';
    v.minute++; v.day++; total++;
    return null;
  };
}
export const limited = counter(LIMITS);
