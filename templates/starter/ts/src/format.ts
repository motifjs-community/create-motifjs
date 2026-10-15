const timeFormat = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: false });
const dayFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

const DAY = 86_400_000;
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** The short date of a list row: the time today, "Yesterday", else the day. */
export function formatDay(time: number, now = Date.now()): string {
  if (sameDay(time, now)) return timeFormat.format(time);
  if (sameDay(time, now - DAY)) return 'Yesterday';
  return dayFormat.format(time);
}

/** The full date and time of the editor's meta line. */
export function formatDateTime(time: number): string {
  return dateTimeFormat.format(time);
}
