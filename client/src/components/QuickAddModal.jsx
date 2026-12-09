import ItemForm from "./ItemForm.jsx";
import Modal from "./Modal.jsx";
import { ErrorMessage, Loading } from "./Status.jsx";
import { useApi } from "./useApi.js";
import { api } from "../lib/api.js";

// Quick Add pop-up: the existing assignment/event form with Save and Cancel.
export default function QuickAddModal({ kind, onSaved, onClose }) {
  const { data: courses, error, loading } = useApi(() => api.listCourses());
  return (
    <Modal title={kind === "assignment" ? "Quick Add Assignment" : "Quick Add Event"} onClose={onClose}>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {courses && (
        <ItemForm
          kind={kind}
          courses={courses}
          submitLabel={kind === "assignment" ? "Save Assignment" : "Save Event"}
          onSaved={onSaved}
        />
      )}
      <button type="button" className="btn btn-block modal-cancel" onClick={onClose}>
        Cancel
      </button>
    </Modal>
  );
}
