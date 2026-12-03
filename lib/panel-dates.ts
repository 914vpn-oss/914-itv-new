export const reminderTimezone = 'America/New_York';

// RedTeam's timezone-free API timestamps matched UTC in the owner's screenshots.
// Use this verified interpretation for reviewed dates and owner-authorized sync.
export function redTeamLocalExpiry(raw: string | null): { date: string; label: string } | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(raw)) return null;
  const iso = raw.replace(' ', 'T') + 'Z';
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime()) || instant.toISOString().slice(0, 19) !== iso.slice(0, 19)) return null;
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: reminderTimezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant);
  const value = (type: string) => parts.find(p => p.type === type)?.value;
  return { date: `${value('year')}-${value('month')}-${value('day')}`, label: new Intl.DateTimeFormat('en-US', { timeZone: reminderTimezone, dateStyle: 'medium', timeStyle: 'long' }).format(instant) };
}

export function validReminderDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function bestPanelLocalExpiry(raw: string | null): { date: string; label: string } | null {
  // Require an explicit offset; never interpret provider times in the host timezone.
  if (!raw || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)) return null;
  if (!validReminderDate(raw.slice(0, 10))) return null;
  const instant = new Date(raw);
  if (Number.isNaN(instant.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: reminderTimezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant);
  const value = (type: string) => parts.find(p => p.type === type)?.value;
  return { date: `${value('year')}-${value('month')}-${value('day')}`, label: new Intl.DateTimeFormat('en-US', { timeZone: reminderTimezone, dateStyle: 'medium', timeStyle: 'long' }).format(instant) };
}
