import { useState } from "react";
import { Link } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import PriorityBars from "../components/PriorityBars.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { formatDateTime, itemColor, PRIORITY_LABELS } from "../lib/format.js";
import { editPath } from "../lib/paths.js";

export default function TaskListPage() {
  // The API returns unfinished assignments highest priority first, then by due date.
  const { data: assignments, error, loading, reload } = useApi(() => api.listAssignments("open"));
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [completed, setCompleted] = useState(null);
  const now = new Date().toISOString();

  const markComplete = async (a) => {
    setBusyId(a.assignment_id);
    setActionError(null);
    try {
      await api.completeAssignment(a.assignment_id, {});
      setCompleted(a.title);
      await reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  };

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
      {completed && (
        <p className="alert alert-success" role="status">
          <strong>{completed}</strong> marked complete. It&apos;s now in <Link to="/tasks/completed">Completed Work</Link>.
        </p>
      )}
      <ErrorMessage error={actionError} />
      {loading && !assignments && <Loading />}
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
                    <li key={a.assignment_id} className="item-row">
                      <div className="item" style={{ "--item-color": itemColor(a) }}>
                        <span className="item-main">
                          <span className="item-title">{a.title}</span>
                          <span className="item-meta">
                            {a.course?.course_name ? `${a.course.course_name} · ` : ""}
                            {a.due_at < now ? <span className="overdue">Overdue · </span> : null}
                            Due {formatDateTime(a.due_at)}
                          </span>
                          {a.description && <span className="item-meta">{a.description}</span>}
                        </span>
                        <PriorityBars value={a.priority} />
                      </div>
                      <div className="item-actions">
                        <button
                          type="button"
                          className="btn btn-success"
                          onClick={() => markComplete(a)}
                          disabled={busyId === a.assignment_id}
                          aria-label={`Mark ${a.title} complete`}
                        >
                          {busyId === a.assignment_id ? "Saving…" : "✓ Complete"}
                        </button>
                        <Link to={editPath("assignment", a.assignment_id)} className="btn" aria-label={`Edit ${a.title}`}>
                          Edit
                        </Link>
                      </div>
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
