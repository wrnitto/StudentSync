const DAY_MS = 24 * 60 * 60 * 1000;
const STEP_DAYS = { "FREQ=DAILY": 1, "FREQ=WEEKLY": 7 };
const RRULE_FREQ = { "FREQ=DAILY": "daily", "FREQ=WEEKLY": "weekly", "FREQ=MONTHLY": "monthly" };

// Same local day and time each month, like the calendar's rrule; months without that day are skipped.
function monthlyStart(start, k) {
  const day = start.getDate();
  const d = new Date(start.getFullYear(), start.getMonth() + k, 1, start.getHours(), start.getMinutes(), start.getSeconds());
  if (day > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) return null;
  d.setDate(day);
  return d;
}

// First monthly index worth checking for [from, ...): never skips an overlapping occurrence.
function firstMonthlyIndex(start, duration, from) {
  if (from <= start.getTime() + duration) return 0;
  const months = (from.getFullYear() - start.getFullYear()) * 12 + (from.getMonth() - start.getMonth());
  return Math.max(0, months - 1 - Math.ceil(duration / (28 * DAY_MS)));
}

// Expands an event (one-time or repeating) into occurrences that overlap [from, to).
export function eventOccurrences(event, from, to) {
  const start = new Date(event.start_at);
  const duration = new Date(event.end_at) - start;
  const stepDays = STEP_DAYS[event.recurrence_rule];
  const result = [];
  if (event.recurrence_rule === "FREQ=MONTHLY") {
    for (let k = firstMonthlyIndex(start, duration, from); ; k += 1) {
      const occStart = monthlyStart(start, k);
      if (!occStart) continue;
      if (occStart >= to) break;
      const occEnd = new Date(occStart.getTime() + duration);
      if (occEnd > from) result.push({ event, start: occStart, end: occEnd });
    }
    return result;
  }
  if (!stepDays) {
    if (start < to && start.getTime() + duration > from) result.push({ event, start, end: new Date(start.getTime() + duration) });
    return result;
  }
  const skip = Math.max(0, Math.floor((from - start - duration) / (stepDays * DAY_MS)));
  for (let k = skip; ; k += 1) {
    // Fixed 24h/7d steps, matching the API's conflict check and the calendar's rrule.
    const occStart = new Date(start.getTime() + k * stepDays * DAY_MS);
    if (occStart >= to) break;
    const occEnd = new Date(occStart.getTime() + duration);
    if (occEnd > from) result.push({ event, start: occStart, end: occEnd });
  }
  return result;
}

// Offset-free local time, so the calendar's monthly rrule keeps the same local day and time across DST.
function localIso(value) {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// FullCalendar event objects for assignments (due dates) and events.
export function toCalendarEvents(assignments, events) {
  const assignmentEvents = assignments.map((a) => ({
    id: `assignment-${a.assignment_id}`,
    title: `Due: ${a.title}`,
    start: a.due_at,
    allDay: false,
    backgroundColor: a.course?.color || "#475569",
    borderColor: a.course?.color || "#475569",
    classNames: a.is_completed ? ["is-completed"] : [],
    extendedProps: { kind: "assignment", id: a.assignment_id },
  }));
  const eventEvents = events.map((e) => {
    const color = e.color || e.course?.color || "#64748B";
    const base = {
      id: `event-${e.event_id}`,
      title: e.title,
      backgroundColor: color,
      borderColor: color,
      extendedProps: { kind: "event", id: e.event_id },
    };
    if (!e.recurrence_rule) return { ...base, start: e.start_at, end: e.end_at };
    return {
      ...base,
      rrule: {
        freq: RRULE_FREQ[e.recurrence_rule],
        dtstart: e.recurrence_rule === "FREQ=MONTHLY" ? localIso(e.start_at) : e.start_at,
      },
      duration: new Date(e.end_at) - new Date(e.start_at),
    };
  });
  return [...eventEvents, ...assignmentEvents];
}
