import { useNavigate, useSearchParams } from "react-router-dom";
import ItemForm from "../components/ItemForm.jsx";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";

export default function AddItemPage() {
  const [params, setParams] = useSearchParams();
  const kind = params.get("type") === "event" ? "event" : "assignment";
  const navigate = useNavigate();
  const { data: courses, error, loading } = useApi(() => api.listCourses());

  const setKind = (next) => setParams({ type: next }, { replace: true });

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

      {loading && <Loading />}
      <ErrorMessage error={error} />
      {courses && (
        <ItemForm
          key={kind}
          kind={kind}
          courses={courses}
          submitLabel={kind === "assignment" ? "Save Assignment" : "Save Event"}
          onSaved={(item) => navigate("/dashboard", { state: { saved: item.title } })}
        />
      )}
    </section>
  );
}
