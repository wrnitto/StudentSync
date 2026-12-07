import { Link } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import PriorityBars from "../components/PriorityBars.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { eventTypeLabel, formatDateTime, formatTime, itemColor, REMINDER_TYPE_LABELS } from "../lib/format.js";
import { eventOccurrences } from "../lib/recurrence.js";
import { editPath, taskPath } from "../lib/paths.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export default function DashboardPage() {
  const { student } = useAuth();
  const { data, error, loading } = useApi(() =>
    Promise.all([api.listAssignments("open"), api.listEvents(), api.listReminders("pending")]),
  );

  const name = student?.display_name || student?.email;
  let upcoming = [];
  let occurrences = [];
  let reminders = [];
  if (data) {
    const [assignments, events, pending] = data;
    upcoming = [...assignments].sort((a, b) => a.due_at.localeCompare(b.due_at)).slice(0, 5);
    const now = new Date();
    const weekAhead = new Date(now.getTime() + 7 * DAY_MS);
    occurrences = events
      .flatMap((e) => eventOccurrences(e, now, weekAhead))
      .sort((a, b) => a.start - b.start)
      .slice(0, 5);
    reminders = pending.filter((r) => new Date(r.scheduled_at) > now).slice(0, 5);
  }

  return (
    <section>
      <PageTitle subtitle="Main Student View">Dashboard</PageTitle>
      <p className="welcome">Welcome back, {name}!</p>

      <div className="quick-add card">
        <h2>Quick Add</h2>
        <div className="button-row">
          <Link to="/add?type=assignment" className="btn btn-primary">
            + Assignment
          </Link>
          <Link to="/add?type=event" className="btn btn-primary">
            + Event
          </Link>
        </div>
      </div>

      <div className="tile-row">
        <Link to="/tasks" className="tile">
          <strong>Task List</strong>
          <span>Unfinished work by priority</span>
        </Link>
        <Link to="/calendar" className="tile">
          <strong>Calendar</strong>
          <span>Weekly and monthly views</span>
        </Link>
      </div>

      {loading && <Loading />}
      <ErrorMessage error={error} />
      {data && (
        <div className="dashboard-grid">
          <div className="card">
            <h2>Upcoming Assignments</h2>
            {upcoming.length === 0 ? (
              <p className="muted">Nothing due. Nice work!</p>
            ) : (
              <ul className="item-list">
                {upcoming.map((a) => (
                  <li key={a.assignment_id}>
                    <Link to={taskPath(a.assignment_id)} className="item" style={{ "--item-color": itemColor(a) }}>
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
          </div>

          <div className="card">
            <h2>Events This Week</h2>
            {occurrences.length === 0 ? (
              <p className="muted">No events in the next 7 days.</p>
            ) : (
              <ul className="item-list">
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
          </div>

          <div className="card">
            <h2>Reminders</h2>
            {reminders.length === 0 ? (
              <p className="muted">No upcoming reminders.</p>
            ) : (
              <ul className="item-list">
                {reminders.map((r) => (
                  <li key={r.reminder_id}>
                    <Link to={taskPath(r.assignment.assignment_id)} className="item" style={{ "--item-color": itemColor(r.assignment) }}>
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
