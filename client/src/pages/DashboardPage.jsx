import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import PriorityBars from "../components/PriorityBars.jsx";
import QuickAddModal from "../components/QuickAddModal.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { eventTypeLabel, formatDateTime, formatTime, itemColor, REMINDER_TYPE_LABELS } from "../lib/format.js";
import { eventOccurrences } from "../lib/recurrence.js";
import { editPath } from "../lib/paths.js";

const DAY_MS = 24 * 60 * 60 * 1000;
// Specification 3: each preview shows at most three items (stored records are not limited).
const PREVIEW_LIMIT = 3;

export default function DashboardPage() {
  const { student } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [quickAdd, setQuickAdd] = useState(null);
  const [saved, setSaved] = useState(location.state?.saved ?? null);
  const { data, error, loading, reload } = useApi(() =>
    Promise.all([api.listAssignments("open"), api.listEvents(), api.listReminders("pending")]),
  );

  const name = student?.display_name || student?.email;
  let upcoming = [];
  let occurrences = [];
  let reminders = [];
  if (data) {
    const [assignments, events, pending] = data;
    upcoming = [...assignments].sort((a, b) => a.due_at.localeCompare(b.due_at)).slice(0, PREVIEW_LIMIT);
    const now = new Date();
    const weekAhead = new Date(now.getTime() + 7 * DAY_MS);
    occurrences = events
      .flatMap((e) => eventOccurrences(e, now, weekAhead))
      .sort((a, b) => a.start - b.start)
      .slice(0, PREVIEW_LIMIT);
    reminders = pending.filter((r) => new Date(r.scheduled_at) > now).slice(0, PREVIEW_LIMIT);
  }

  const onQuickSaved = (item) => {
    setQuickAdd(null);
    setSaved(item.title);
    if (location.state?.saved) navigate(".", { replace: true, state: null });
    reload();
  };

  return (
    <section>
      <PageTitle subtitle="Main Student View">Dashboard</PageTitle>
      <p className="welcome">Welcome back, {name}!</p>

      {saved && (
        <p className="alert alert-success" role="status">
          <strong>{saved}</strong> was saved.
        </p>
      )}

      <div className="quick-add card">
        <h2>Quick Add</h2>
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={() => setQuickAdd("assignment")}>
            + Assignment
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setQuickAdd("event")}>
            + Event
          </button>
        </div>
      </div>
      {quickAdd && <QuickAddModal kind={quickAdd} onSaved={onQuickSaved} onClose={() => setQuickAdd(null)} />}

      {loading && !data && <Loading />}
      <ErrorMessage error={error} />
      {data && (
        <div className="dashboard-grid">
          <div className="card">
            <h2>Upcoming Assignments</h2>
            {upcoming.length === 0 ? (
              <p className="muted">Nothing due. Nice work!</p>
            ) : (
              <ul className="item-list" data-testid="preview-assignments">
                {upcoming.map((a) => (
                  <li key={a.assignment_id}>
                    <Link to={editPath("assignment", a.assignment_id)} className="item" style={{ "--item-color": itemColor(a) }}>
                      <span className="item-main">
                        <span className="item-title">{a.title}</span>
                        <span className="item-meta">
                          {a.course?.course_name ? `${a.course.course_name} · ` : ""}Due {formatDateTime(a.due_at)}
                        </span>
                      </span>
                      <PriorityBars value={a.priority} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/tasks" className="see-all">See all in Task List →</Link>
          </div>

          <div className="card">
            <h2>Events This Week</h2>
            {occurrences.length === 0 ? (
              <p className="muted">No events in the next 7 days.</p>
            ) : (
              <ul className="item-list" data-testid="preview-events">
                {occurrences.map(({ event, start, end }) => (
                  <li key={`${event.event_id}-${start.toISOString()}`}>
                    <Link to={editPath("event", event.event_id)} className="item" style={{ "--item-color": itemColor(event) }}>
                      <span className="item-main">
                        <span className="item-title">{event.title}</span>
                        <span className="item-meta">
                          {eventTypeLabel(event.event_type)} · {formatDateTime(start.toISOString())}–{formatTime(end.toISOString())}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/calendar" className="see-all">Open Calendar →</Link>
          </div>

          <div className="card">
            <h2>Reminders</h2>
            {reminders.length === 0 ? (
              <p className="muted">No upcoming reminders.</p>
            ) : (
              <ul className="item-list" data-testid="preview-reminders">
                {reminders.map((r) => (
                  <li key={r.reminder_id}>
                    <Link to={editPath("assignment", r.assignment.assignment_id)} className="item" style={{ "--item-color": itemColor(r.assignment) }}>
                      <span className="item-main">
                        <span className="item-title">{r.assignment.title}</span>
                        <span className="item-meta">
                          {formatDateTime(r.scheduled_at)} · {REMINDER_TYPE_LABELS[r.reminder_type]}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
