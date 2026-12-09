import { useMemo, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import rrulePlugin from "@fullcalendar/rrule";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { eventTypeLabel, formatDateTime, formatTime, itemColor } from "../lib/format.js";
import { eventOccurrences, toCalendarEvents } from "../lib/recurrence.js";
import { editPath } from "../lib/paths.js";
import Modal from "./Modal.jsx";
import { ErrorMessage, Loading } from "./Status.jsx";
import { useApi } from "./useApi.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Overlapping timed-event occurrences within [from, to): returns pairs and a set of
// "eventId|startMs" keys used to outline the overlapping events on the calendar.
function findOverlaps(events, from, to) {
  const occ = events.flatMap((e) => eventOccurrences(e, from, to)).sort((a, b) => a.start - b.start);
  const pairs = [];
  const keys = new Set();
  for (let i = 0; i < occ.length; i += 1) {
    for (let j = i + 1; j < occ.length && occ[j].start < occ[i].end; j += 1) {
      if (occ[j].event.event_id === occ[i].event.event_id) continue;
      pairs.push([occ[i], occ[j]]);
      keys.add(`${occ[i].event.event_id}|${occ[i].start.getTime()}`);
      keys.add(`${occ[j].event.event_id}|${occ[j].start.getTime()}`);
    }
  }
  return { pairs, keys };
}

function dayItems(assignments, events, day) {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const to = new Date(from.getTime() + DAY_MS);
  const due = assignments
    .filter((a) => new Date(a.due_at) >= from && new Date(a.due_at) < to)
    .map((a) => ({ kind: "assignment", id: a.assignment_id, at: new Date(a.due_at), item: a }));
  const occ = events
    .flatMap((e) => eventOccurrences(e, from, to))
    .map((o) => ({ kind: "event", id: o.event.event_id, at: o.start, end: o.end, item: o.event }));
  return [...occ, ...due].sort((a, b) => a.at - b.at);
}

function DayPopup({ day, assignments, events, onClose }) {
  const items = dayItems(assignments, events, day);
  const title = day.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return (
    <Modal title={title} onClose={onClose} wide>
      {items.length === 0 ? (
        <p className="card muted">Nothing scheduled.</p>
      ) : (
        <ul className="item-list card day-list">
          {items.map((i) => (
            <li key={`${i.kind}-${i.id}-${i.at.getTime()}`}>
              <Link to={editPath(i.kind, i.id)} className={`item ${i.item.is_completed ? "completed" : ""}`} style={{ "--item-color": itemColor(i.item) }}>
                <span className="item-main">
                  <span className="item-title">
                    {i.kind === "assignment" ? `Due: ${i.item.title}` : i.item.title}
                  </span>
                  <span className="item-meta">
                    {i.kind === "assignment"
                      ? `${i.item.course?.course_name ? `${i.item.course.course_name} · ` : ""}${formatTime(i.at.toISOString())}${i.item.is_completed ? " · Completed" : ""}`
                      : `${eventTypeLabel(i.item.event_type)} · ${formatTime(i.at.toISOString())}–${formatTime(i.end.toISOString())}`}
                  </span>
                  {i.item.description && <span className="item-meta">{i.item.description}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-block" onClick={onClose}>
        Close
      </button>
    </Modal>
  );
}

// Shared calendar for the Weekly View (default) and Monthly View pages.
export default function CalendarView({ view }) {
  const navigate = useNavigate();
  const { data, error, loading } = useApi(() => Promise.all([api.listAssignments("all"), api.listEvents(), api.listCourses()]));
  const [range, setRange] = useState(null);
  const [day, setDay] = useState(null);
  const isWeek = view === "week";
  const [assignments, events, courses] = data || [[], [], []];

  const overlaps = useMemo(
    () => (isWeek && range && data ? findOverlaps(data[1], range.start, range.end) : { pairs: [], keys: new Set() }),
    [isWeek, range, data],
  );

  return (
    <>
      <div className="segmented" aria-label="Calendar view">
        <Link to="/calendar/weekly" className={isWeek ? "active" : ""} aria-current={isWeek ? "page" : undefined}>
          Weekly
        </Link>
        <Link to="/calendar/monthly" className={!isWeek ? "active" : ""} aria-current={!isWeek ? "page" : undefined}>
          Monthly
        </Link>
      </div>
      <div className="button-row">
        <Link to="/add?type=event" className="btn btn-primary">
          + Add Event
        </Link>
        <Link to="/add?type=assignment" className="btn">
          + Add Assignment
        </Link>
      </div>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {isWeek && overlaps.pairs.length > 0 && (
        <div className="alert alert-warning" role="alert" data-testid="overlap-warning">
          <strong>⚠ Overlapping events this week:</strong>
          <ul>
            {overlaps.pairs.map(([a, b]) => (
              <li key={`${a.event.event_id}-${a.start.getTime()}-${b.event.event_id}-${b.start.getTime()}`}>
                {a.event.title} and {b.event.title} ({formatDateTime(b.start.toISOString())})
              </li>
            ))}
          </ul>
        </div>
      )}
      {!isWeek && data && <p className="hint">Select a date to see everything scheduled that day.</p>}
      {data && (
        <div className="card calendar">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, rrulePlugin]}
            initialView={isWeek ? "timeGridWeek" : "dayGridMonth"}
            headerToolbar={{ left: "prev,next today", center: "title", right: "" }}
            events={toCalendarEvents(assignments, events)}
            datesSet={({ start, end }) => setRange((r) => (r && r.start.getTime() === start.getTime() && r.end.getTime() === end.getTime() ? r : { start, end }))}
            eventClassNames={({ event }) => {
              const { kind, id } = event.extendedProps;
              return kind === "event" && overlaps.keys.has(`${id}|${event.start.getTime()}`) ? ["has-overlap"] : [];
            }}
            eventClick={({ event, jsEvent }) => {
              jsEvent.preventDefault();
              const { kind, id } = event.extendedProps;
              if (!isWeek) {
                const cell = jsEvent.target.closest("[data-date]")?.dataset.date;
                setDay(cell ? new Date(`${cell}T00:00:00`) : event.start);
                return;
              }
              navigate(editPath(kind, id));
            }}
            dateClick={isWeek ? undefined : ({ date }) => setDay(date)}
            moreLinkClick={({ date }) => {
              setDay(date);
              return "none";
            }}
            height="auto"
            scrollTime="08:00:00"
            dayMaxEvents={3}
            nowIndicator
          />
        </div>
      )}
      {day && data && <DayPopup day={day} assignments={assignments} events={events} onClose={() => setDay(null)} />}
      <div className="card">
        <h2>Course Colors</h2>
        {courses.length === 0 ? (
          <p className="muted">
            No courses yet. <Link to="/courses">Add a course</Link>.
          </p>
        ) : (
          <ul className="legend">
            {courses.map((c) => (
              <li key={c.course_id}>
                <span className="dot" style={{ background: c.color }} /> {c.course_name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
