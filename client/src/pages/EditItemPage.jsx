import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import ItemForm from "../components/ItemForm.jsx";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { formatDateTime, REMINDER_TYPE_LABELS } from "../lib/format.js";

export default function EditItemPage() {
  const [params] = useSearchParams();
  const kind = params.get("kind");
  const id = params.get("id");
  const navigate = useNavigate();
  const [deleteError, setDeleteError] = useState(null);
  const valid = kind === "assignment" || kind === "event";
  const { data, error, loading } = useApi(
    () =>
      valid
        ? Promise.all([kind === "assignment" ? api.getAssignment(id) : api.getEvent(id), api.listCourses()])
        : Promise.resolve(null),
    [kind, id],
  );
  if (!valid) return <Navigate to="/dashboard" replace />;

  const [item, courses] = data || [];
  const label = kind === "assignment" ? "assignment" : "event";

  const onDelete = async () => {
    if (!window.confirm(`Delete this ${label}? This cannot be undone.`)) return;
    try {
      if (kind === "assignment") {
        await api.deleteAssignment(id);
        navigate("/tasks", { replace: true });
      } else {
        await api.deleteEvent(id);
        navigate("/calendar/weekly", { replace: true });
      }
    } catch (err) {
      setDeleteError(err);
    }
  };

  return (
    <section className="narrow">
      <PageTitle subtitle={item ? `Editing ${label}: ${item.title}` : undefined}>Edit Item</PageTitle>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {item && (
        <>
          <ItemForm
            kind={kind}
            item={item}
            courses={courses}
            submitLabel="Save Changes"
            onSaved={() => navigate(kind === "assignment" ? (item.is_completed ? "/tasks/completed" : "/tasks") : "/calendar/weekly")}
          />
          {kind === "assignment" && item.reminder?.length > 0 && (
            <div className="card">
              <h2>Reminders</h2>
              <ul className="plain-list">
                {item.reminder.map((r) => (
                  <li key={r.reminder_id}>
                    {formatDateTime(r.scheduled_at)} · {REMINDER_TYPE_LABELS[r.reminder_type]}{" "}
                    <span className={`badge badge-${r.status}`}>{r.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ErrorMessage error={deleteError} />
          <button type="button" className="btn btn-danger btn-block" onClick={onDelete}>
            Delete {label === "assignment" ? "Assignment" : "Event"}
          </button>
        </>
      )}
    </section>
  );
}
