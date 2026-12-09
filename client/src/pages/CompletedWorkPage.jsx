import { useState } from "react";
import { Link } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { formatDateTime, itemColor } from "../lib/format.js";
import { editPath } from "../lib/paths.js";

export default function CompletedWorkPage() {
  const { data: assignments, error, loading, reload } = useApi(() => api.listAssignments("completed"));
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  const toggleReview = async (a) => {
    setBusyId(a.assignment_id);
    setActionError(null);
    try {
      await api.updateAssignment(a.assignment_id, { marked_for_review: !a.marked_for_review });
      await reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  };

  const flagged = assignments?.filter((a) => a.marked_for_review).length ?? 0;

  return (
    <section>
      <PageTitle subtitle="Finished assignments, most recent first">Completed Work</PageTitle>
      <div className="button-row">
        <Link to="/tasks" className="btn">
          ← Task List
        </Link>
      </div>
      {assignments && flagged > 0 && (
        <p className="alert alert-info" role="status">
          {flagged} assignment{flagged === 1 ? "" : "s"} marked for review.
        </p>
      )}
      <ErrorMessage error={actionError} />
      {loading && !assignments && <Loading />}
      <ErrorMessage error={error} />
      {assignments &&
        (assignments.length === 0 ? (
          <p className="card muted">No completed assignments yet.</p>
        ) : (
          <ul className="item-list card">
            {assignments.map((a) => (
              <li key={a.assignment_id} className="item-row">
                <Link to={editPath("assignment", a.assignment_id)} className="item completed" style={{ "--item-color": itemColor(a) }}>
                  <span className="item-main">
                    <span className="item-title">
                      ✓ {a.title} {a.marked_for_review && <span className="badge badge-review">For review</span>}
                    </span>
                    <span className="item-meta">
                      {a.course?.course_name ? `${a.course.course_name} · ` : ""}Completed {formatDateTime(a.completed_at)}
                    </span>
                    {a.completion_notes && <span className="item-notes">“{a.completion_notes}”</span>}
                  </span>
                </Link>
                <div className="item-actions">
                  <button
                    type="button"
                    className={`btn btn-review ${a.marked_for_review ? "on" : ""}`}
                    aria-pressed={Boolean(a.marked_for_review)}
                    onClick={() => toggleReview(a)}
                    disabled={busyId === a.assignment_id}
                  >
                    {a.marked_for_review ? "★ Marked for Review" : "☆ Mark for Review"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
