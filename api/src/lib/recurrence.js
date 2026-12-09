// Recurrence rules supported by StudentSync: null (one-time), FREQ=DAILY, FREQ=WEEKLY, FREQ=MONTHLY.
export const RECURRENCE_RULES = ["FREQ=DAILY", "FREQ=WEEKLY", "FREQ=MONTHLY"];

const DAY_MS = 24 * 60 * 60 * 1000;
const STEP_MS = { "FREQ=DAILY": DAY_MS, "FREQ=WEEKLY": 7 * DAY_MS };

// How far ahead a repeating event is checked for conflicts.
export const CONFLICT_HORIZON_DAYS = 180;

// Start (ms) of the k-th occurrence, or null when that month has no such day (e.g. the 31st),
// matching the calendar's rrule.
export function occurrenceStart(start, rule, k) {
  if (STEP_MS[rule]) return start + k * STEP_MS[rule];
  const d = new Date(start);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + k);
  const monthDays = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  if (day > monthDays) return null;
  d.setUTCDate(day);
  return d.getTime();
}

// Returns up to `limit` occurrences ({ start, end } in ms) of an event that overlap [from, to).
export function occurrences(event, from, to, limit = Infinity) {
  const start = new Date(event.start_at).getTime();
  const end = new Date(event.end_at).getTime();
  const rule = event.recurrence_rule;
  if (!RECURRENCE_RULES.includes(rule)) return start < to && end > from ? [{ start, end }] : [];

  const duration = end - start;
  // Monthly steps are at least 28 days, so this never skips an overlapping occurrence.
  const minStep = STEP_MS[rule] ?? 28 * DAY_MS;
  const result = [];
  for (let k = Math.max(0, Math.floor((from - end) / minStep)); result.length < limit; k += 1) {
    const occStart = occurrenceStart(start, rule, k);
    if (occStart === null) continue;
    if (occStart >= to) break;
    if (occStart + duration > from) result.push({ start: occStart, end: occStart + duration });
  }
  return result;
}

// Lists existing events that overlap any occurrence of the candidate event.
export function findConflicts(candidate, existingEvents) {
  const candStart = new Date(candidate.start_at).getTime();
  const candEnd = new Date(candidate.end_at).getTime();
  // A repeating series is checked from today (or its start, if later) so edits to
  // an older series still look at upcoming occurrences.
  const from = candidate.recurrence_rule ? Math.max(candStart, Date.now()) : candStart;
  const horizon = candidate.recurrence_rule ? from + CONFLICT_HORIZON_DAYS * DAY_MS : candEnd;
  const candidateOccurrences = occurrences(candidate, from, horizon);

  const conflicts = [];
  for (const event of existingEvents) {
    for (const occ of candidateOccurrences) {
      const [overlap] = occurrences(event, occ.start, occ.end, 1);
      if (overlap) {
        conflicts.push({
          event_id: event.event_id,
          title: event.title,
          event_type: event.event_type,
          recurrence_rule: event.recurrence_rule,
          start_at: new Date(overlap.start).toISOString(),
          end_at: new Date(overlap.end).toISOString(),
        });
        break;
      }
    }
  }
  return conflicts;
}
