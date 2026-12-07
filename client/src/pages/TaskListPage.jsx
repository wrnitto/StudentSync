import { Link } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import PriorityBars from "../components/PriorityBars.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { formatDateTime, itemColor, PRIORITY_LABELS } from "../lib/format.js";
import { taskPath } from "../lib/paths.js";

export default function TaskListPage() {
  // The API returns unfinished assignments highest priority first, then by due date.
  const { data: assignments, error, loading } = useApi(() => api.listAssignments("open"));
  const now = new Date().toISOString();

  return (
    <section>
      <PageTitle subtitle="Unfinished assignments, highest priority first">Task List</PageTitle>
      <div className="button-row">
        <Link to="/add?type=assignment" className="btn btn-primary">
          + Add Assignment
        </Link>
        <Link to="/tasks/completed" className="btn">
          Completed Work
        </Link>
      </div>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {assignments &&
        (assignments.length === 0 ? (
          <p className="card muted">No unfinished assignments.</p>
        ) : (
          [3, 2, 1].map((p) => {
            const group = assignments.filter((a) => a.priority === p);
            if (group.length === 0) return null;
            return (
              <div key={p} className="card">
                <h2>
                  <PriorityBars value={p} /> {PRIORITY_LABELS[p]} priority
                </h2>
                <ul className="item-list">
                  {group.map((a) => (
                    <li key={a.assignment_id}>
                      <Link to={taskPath(a.assignment_id)} className="item" style={{ "--item-color": itemColor(a) }}>
                        <span className="item-main">
                          <span className="item-title">{a.title}</span>
                          <span className="item-meta">
                            {a.course?.course_name ? `${a.course.course_name} · ` : ""}
                            {a.due_at < now ? <span className="overdue">Overdue · </span> : null}
                            Due {formatDateTime(a.due_at)}
                          </span>
                        </span>
                        <PriorityBars value={a.priority} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        ))}
    </section>
  );
}
