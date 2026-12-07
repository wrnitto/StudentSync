import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ItemForm from "../components/ItemForm.jsx";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";
import { editPath, taskPath } from "../lib/paths.js";

export default function AddItemPage() {
  const [params, setParams] = useSearchParams();
  const kind = params.get("type") === "event" ? "event" : "assignment";
  const { data: courses, error, loading } = useApi(() => api.listCourses());
  const [saved, setSaved] = useState(null);
  const [formKey, setFormKey] = useState(0);

  const setKind = (next) => {
    setParams({ type: next }, { replace: true });
    setSaved(null);
  };

  const savedId = saved && (saved.assignment_id || saved.event_id);
  const savedKind = saved?.assignment_id ? "assignment" : "event";

  return (
    <section className="narrow">
      <PageTitle>Add Assignment/Event</PageTitle>
      <div className="segmented" role="tablist" aria-label="Item type">
        {["assignment", "event"].map((k) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? "active" : ""} onClick={() => setKind(k)}>
            {k === "assignment" ? "Assignment" : "Event"}
          </button>
        ))}
      </div>

      {saved && (
        <div className="alert alert-success" role="status">
          <strong>{saved.title}</strong> was saved.
          <div className="button-row">
            <Link to={editPath(savedKind, savedId)} className="btn">
              Edit Item
            </Link>
            {savedKind === "assignment" ? (
              <Link to={taskPath(savedId)} className="btn">
                View Details
              </Link>
            ) : (
              <Link to="/calendar/weekly" className="btn">
                View Calendar
              </Link>
            )}
            <Link to="/dashboard" className="btn">
              Dashboard
            </Link>
          </div>
        </div>
      )}

      {loading && <Loading />}
      <ErrorMessage error={error} />
      {courses && (
        <ItemForm
          key={`${kind}-${formKey}`}
          kind={kind}
          courses={courses}
          submitLabel={kind === "assignment" ? "Save Assignment" : "Save Event"}
          onSaved={(item) => {
            setSaved(item);
            setFormKey((k) => k + 1);
            window.scrollTo(0, 0);
          }}
        />
      )}
    </section>
  );
}
