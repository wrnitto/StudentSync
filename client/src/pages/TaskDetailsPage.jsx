import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Field from "../components/Field.jsx";
import PageTitle from "../components/PageTitle.jsx";
import PriorityBars from "../components/PriorityBars.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { formatDateTime, itemColor, PRIORITY_LABELS, REMINDER_TYPE_LABELS } from "../lib/format.js";
import { editPath } from "../lib/paths.js";

export default function TaskDetailsPage() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const { data: a, error, loading, reload } = useApi(() => api.getAssignment(id), [id]);
  const [completing, setCompleting] = useState(false);
  const [notes, setNotes] = useState("");
  const [notesError, setNotesError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [saving, setSaving] = useState(false);

  const complete = async (e) => {
    e.preventDefault();
    if (notes.length > 2000) {
      setNotesError("Notes must be 2000 characters or fewer.");
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      await api.completeAssignment(id, { completion_notes: notes.trim() || null });
      setCompleting(false);
      await reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="narrow">
      <PageTitle>Task Details</PageTitle>
      <div className="button-row">
        <Link to={a?.is_completed ? "/tasks/completed" : "/tasks"} className="btn">
          ← {a?.is_completed ? "Completed Work" : "Task List"}
        </Link>
      </div>
      {loading && !a && <Loading />}
      <ErrorMessage error={error} />
      {a && (
        <article className="card detail" style={{ "--item-color": itemColor(a) }}>
          <h2 className="detail-title">{a.title}</h2>
          {a.is_completed && <p className="badge badge-success">Completed {formatDateTime(a.completed_at)}</p>}
          <dl className="detail-list">
            <dt>Course</dt>
            <dd>
              {a.course ? (
                <>
                  <span className="dot" style={{ background: a.course.color }} /> {a.course.course_name}
                </>
              ) : (
                "No course"
              )}
            </dd>
            <dt>Due</dt>
            <dd>{formatDateTime(a.due_at)}</dd>
            <dt>Priority</dt>
            <dd>
              <PriorityBars value={a.priority} /> {PRIORITY_LABELS[a.priority]}
            </dd>
            <dt>Description</dt>
            <dd className="pre">{a.description || <span className="muted">None</span>}</dd>
            {a.is_completed && (
              <>
                <dt>Completion notes</dt>
                <dd className="pre">{a.completion_notes || <span className="muted">None</span>}</dd>
              </>
            )}
            <dt>Reminders</dt>
            <dd>
              {a.reminder?.length ? (
                <ul className="plain-list">
                  {a.reminder.map((r) => (
                    <li key={r.reminder_id}>
                      {formatDateTime(r.scheduled_at)} · {REMINDER_TYPE_LABELS[r.reminder_type]}{" "}
                      <span className={`badge badge-${r.status}`}>{r.status}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="muted">None</span>
              )}
            </dd>
          </dl>

          <ErrorMessage error={actionError} />
          {completing ? (
            <form onSubmit={complete} className="form" noValidate>
              <Field label="Completion notes" htmlFor="completion_notes" error={notesError} hint="Optional">
                <textarea
                  id="completion_notes"
                  rows={3}
                  value={notes}
                  maxLength={2000}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setNotesError(null);
                  }}
                />
              </Field>
              <div className="button-row">
                <button type="button" className="btn" onClick={() => setCompleting(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-success" disabled={saving}>
                  {saving ? "Saving…" : "Confirm Complete"}
                </button>
              </div>
            </form>
          ) : (
            <div className="button-row">
              <Link to={editPath("assignment", a.assignment_id)} className="btn btn-primary">
                Edit Item
              </Link>
              {!a.is_completed && (
                <button type="button" className="btn btn-success" onClick={() => setCompleting(true)}>
                  Mark Complete
                </button>
              )}
            </div>
          )}
        </article>
      )}
    </section>
  );
}
