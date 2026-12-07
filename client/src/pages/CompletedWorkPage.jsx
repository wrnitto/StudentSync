import { Link } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { formatDateTime, itemColor } from "../lib/format.js";
import { taskPath } from "../lib/paths.js";

export default function CompletedWorkPage() {
  const { data: assignments, error, loading } = useApi(() => api.listAssignments("completed"));

  return (
    <section>
      <PageTitle subtitle="Finished assignments, most recent first">Completed Work</PageTitle>
      <div className="button-row">
        <Link to="/tasks" className="btn">
          ← Task List
        </Link>
      </div>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {assignments &&
        (assignments.length === 0 ? (
          <p className="card muted">No completed assignments yet.</p>
        ) : (
          <ul className="item-list card">
            {assignments.map((a) => (
              <li key={a.assignment_id}>
                <Link to={taskPath(a.assignment_id)} className="item completed" style={{ "--item-color": itemColor(a) }}>
                  <span className="item-main">
                    <span className="item-title">✓ {a.title}</span>
                    <span className="item-meta">
                      {a.course?.course_name ? `${a.course.course_name} · ` : ""}Completed {formatDateTime(a.completed_at)}
                    </span>
                    {a.completion_notes && <span className="item-notes">“{a.completion_notes}”</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
