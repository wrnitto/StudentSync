import { useState } from "react";
import Field from "../components/Field.jsx";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api, ApiError } from "../lib/api.js";

const EMPTY = { course_name: "", color: "#2563EB", description: "" };

function validate(v) {
  const e = {};
  if (!v.course_name.trim()) e.course_name = "Course name is required.";
  else if (v.course_name.trim().length > 100) e.course_name = "Course name must be 100 characters or fewer.";
  if (v.description.length > 2000) e.description = "Description must be 2000 characters or fewer.";
  return e;
}

function CourseForm({ initial, submitLabel, onSubmit, onCancel, idPrefix }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const onChange = (e) => {
    setValues({ ...values, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await onSubmit({
        course_name: values.course_name.trim(),
        color: values.color.toUpperCase(),
        description: values.description.trim() || null,
      });
      setValues(EMPTY);
    } catch (err) {
      if (err instanceof ApiError && err.details) {
        setErrors(Object.fromEntries(Object.entries(err.details).map(([k, m]) => [k, [].concat(m).join(" ")])));
      }
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="field-row">
        <Field label="Course name" htmlFor={`${idPrefix}-name`} error={errors.course_name} required>
          <input
            id={`${idPrefix}-name`}
            name="course_name"
            value={values.course_name}
            onChange={onChange}
            maxLength={100}
            placeholder="e.g. CSCI 430 Software Engineering"
          />
        </Field>
        <Field label="Color" htmlFor={`${idPrefix}-color`} error={errors.color} required>
          <input id={`${idPrefix}-color`} name="color" type="color" value={values.color} onChange={onChange} />
        </Field>
      </div>
      <Field
        label="Required materials"
        htmlFor={`${idPrefix}-description`}
        error={errors.description}
        hint="Optional. Textbooks, supplies or class notes."
      >
        <textarea
          id={`${idPrefix}-description`}
          name="description"
          rows={3}
          value={values.description}
          onChange={onChange}
          maxLength={2000}
        />
      </Field>
      {formError && (
        <p className="alert alert-error" role="alert">
          {formError}
        </p>
      )}
      <div className="button-row">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

export default function CoursesPage() {
  const { data: courses, error, loading, reload } = useApi(() => api.listCourses());
  const [editingId, setEditingId] = useState(null);
  const [saved, setSaved] = useState(null);

  return (
    <section className="narrow">
      <PageTitle subtitle="Create courses, choose colors and record required materials">Courses</PageTitle>
      {saved && (
        <p className="alert alert-success" role="status">
          <strong>{saved}</strong> was saved.
        </p>
      )}
      <div className="card">
        <h2>Add Course</h2>
        <CourseForm
          idPrefix="new-course"
          initial={EMPTY}
          submitLabel="Save Course"
          onSubmit={async (body) => {
            const course = await api.createCourse(body);
            setSaved(course.course_name);
            await reload();
          }}
        />
      </div>

      {loading && !courses && <Loading />}
      <ErrorMessage error={error} />
      {courses &&
        (courses.length === 0 ? (
          <p className="card muted">No courses yet.</p>
        ) : (
          courses.map((c) => (
            <article key={c.course_id} className="card course-card" style={{ "--item-color": c.color }}>
              {editingId === c.course_id ? (
                <CourseForm
                  idPrefix={`course-${c.course_id}`}
                  initial={{ course_name: c.course_name, color: c.color, description: c.description ?? "" }}
                  submitLabel="Save Changes"
                  onCancel={() => setEditingId(null)}
                  onSubmit={async (body) => {
                    const course = await api.updateCourse(c.course_id, body);
                    setEditingId(null);
                    setSaved(course.course_name);
                    await reload();
                  }}
                />
              ) : (
                <>
                  <h3>
                    <span className="dot" style={{ background: c.color }} /> {c.course_name}
                  </h3>
                  <p className="course-materials pre">
                    {c.description ? (
                      <>
                        <strong>Materials:</strong> {c.description}
                      </>
                    ) : (
                      <span className="muted">No materials listed.</span>
                    )}
                  </p>
                  <button type="button" className="btn" onClick={() => setEditingId(c.course_id)}>
                    Edit Course
                  </button>
                </>
              )}
            </article>
          ))
        ))}
    </section>
  );
}
