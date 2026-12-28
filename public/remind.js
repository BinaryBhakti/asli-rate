// "Can it wait?" as a calendar file: one reminder on the 1st of each month, from next month on.
// Made in the browser and sent nowhere. 10 AM, not all day: some calendars never sound an alarm for an all-day event.
export const firstOfNext = (now = new Date()) => new Date(now.getFullYear(), now.getMonth() + 1, 1);

export function reminders({ title, notes, months, now = new Date() }) {
  const two = (n) => String(n).padStart(2, '0'), from = firstOfNext(now);
  const safe = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Asli Rate//EN', 'BEGIN:VEVENT', `UID:${now.getTime()}@asli-rate.vercel.app`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${from.getFullYear()}${two(from.getMonth() + 1)}01T100000`, 'DURATION:PT15M',
    `RRULE:FREQ=MONTHLY;COUNT=${months}`, `SUMMARY:${safe(title)}`, `DESCRIPTION:${safe(notes)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '']
    .map((line) => (/^[ -~]{0,75}$/.test(line) ? line : line.replace(/.{24}(?=.)/gu, '$&\r\n '))).join('\r\n'); // the format allows 75 bytes a line, and an Indian letter takes 3
}
