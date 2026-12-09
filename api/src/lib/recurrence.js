// Recurrence rules supported by StudentSync: null (one-time), FREQ=DAILY, FREQ=WEEKLY, FREQ=MONTHLY.
export const RECURRENCE_RULES = ["FREQ=DAILY", "FREQ=WEEKLY", "FREQ=MONTHLY"];

const DAY_MS = 24 * 60 * 60 * 1000;
const STEP_MS = { "FREQ=DAILY": DAY_MS, "FREQ=WEEKLY": 7 * DAY_MS };

// How far ahead a repeating event is checked for conflicts.
export const CONFLICT_HORIZON_DAYS = 180;

// Monthly repeats keep the same wall-clock day and time in the students' time zone, like the calendar.
const TIME_ZONE = process.env.APP_TIME_ZONE || "America/Los_Angeles";
const wallFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
  hour: "numeric", minute: "numeric", second: "numeric",
});

function wallClock(ms) {
  const p = Object.fromEntries(wallFormat.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return { y: p.year, m: p.month - 1, d: p.day, h: p.hour, mi: p.minute, s: p.second };
}

// Converts wall-clock parts in TIME_ZONE back to a UTC timestamp.
function fromWallClock(w) {
  const asUtc = Date.UTC(w.y, w.m, w.d, w.h, w.mi, w.s);
  const offset = (t) => {
    const x = wallClock(t);
    return Date.UTC(x.y, x.m, x.d, x.h, x.mi, x.s) - Math.floor(t / 1000) * 1000;
  };
  const first = asUtc - offset(asUtc);
  return asUtc - offset(first);
}

const monthsBetween = (a, b) => (b.y - a.y) * 12 + (b.m - a.m);

// Start (ms) of the k-th occurrence, or null when that month has no such day (e.g. the 31st),
// matching the calendar's rrule.
export function occurrenceStart(start, rule, k) {
  if (STEP_MS[rule]) return start + k * STEP_MS[rule];
  const w = wallClock(start);
  const y = w.y + Math.floor((w.m + k) / 12);
  const m = (w.m + k) % 12;
  if (w.d > new Date(Date.UTC(y, m + 1, 0)).getUTCDate()) return null;
  return fromWallClock({ ...w, y, m });
}

// First occurrence index worth checking for [from, ...): never skips an overlapping occurrence.
function firstIndex(start, end, rule, from) {
  if (from <= end) return 0;
  if (STEP_MS[rule]) return Math.floor((from - end) / STEP_MS[rule]);
  const spanMonths = Math.ceil((end - start) / (28 * DAY_MS));
  return Math.max(0, monthsBetween(wallClock(start), wallClock(from)) - 1 - spanMonths);
}

// Returns up to `limit` occurrences ({ start, end } in ms) of an event that overlap [from, to).
export function occurrences(event, from, to, limit = Infinity) {
  const start = new Date(event.start_at).getTime();
  const end = new Date(event.end_at).getTime();
  const rule = event.recurrence_rule;
  if (!RECURRENCE_RULES.includes(rule)) return start < to && end > from ? [{ start, end }] : [];

  const duration = end - start;
  const result = [];
  for (let k = firstIndex(start, end, rule, from); result.length < limit; k += 1) {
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
