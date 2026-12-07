import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import ItemForm from "../components/ItemForm.jsx";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { taskPath } from "../lib/paths.js";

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
        navigate("/calendar", { replace: true });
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
            onSaved={() => navigate(kind === "assignment" ? taskPath(id) : "/calendar/weekly")}
          />
          <ErrorMessage error={deleteError} />
          <button type="button" className="btn btn-danger btn-block" onClick={onDelete}>
            Delete {label === "assignment" ? "Assignment" : "Event"}
          </button>
        </>
      )}
    </section>
  );
}
