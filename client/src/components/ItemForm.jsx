import { useRef, useState } from "react";
import { api, ApiError } from "../lib/api.js";
import {
  combineDateTime,
  EVENT_TYPES,
  formatDateTime,
  PRIORITY_LABELS,
  RECURRENCE_OPTIONS,
  toDateInput,
  toTimeInput,
} from "../lib/format.js";
import CourseSelect, { NEW_COURSE } from "./CourseSelect.jsx";
import Field from "./Field.jsx";
import PriorityBars from "./PriorityBars.jsx";

const DEFAULT_EVENT_COLOR = "#0EA5E9";
const SERVER_FIELD = {
  due_at: "due_date",
  start_at: "date",
  end_at: "end_time",
  scheduled_at: "reminder_date",
  course_name: "new_course_name",
  color: "color",
};

function initialValues(kind, item) {
  const base = {
    title: item?.title ?? "",
    course_id: item?.course_id ?? "",
    new_course_name: "",
    new_course_color: "#2563EB",
    description: item?.description ?? "",
  };
  if (kind === "assignment") {
    const reminder = item?.reminder?.find((r) => r.reminder_type === "custom" && r.status === "pending");
    return {
      ...base,
      due_date: item ? toDateInput(item.due_at) : "",
      due_time: item ? toTimeInput(item.due_at) : "23:59",
      priority: item ? String(item.priority) : "",
      reminder_id: reminder?.reminder_id ?? null,
      reminder_date: reminder ? toDateInput(reminder.scheduled_at) : "",
      reminder_time: reminder ? toTimeInput(reminder.scheduled_at) : "",
      completion_notes: item?.completion_notes ?? "",
    };
  }
  return {
    ...base,
    event_type: item?.event_type ?? "",
    date: item ? toDateInput(item.start_at) : "",
    start_time: item ? toTimeInput(item.start_at) : "",
    end_time: item ? toTimeInput(item.end_at) : "",
    ends_next_day: item ? toDateInput(item.end_at) !== toDateInput(item.start_at) : false,
    color: item?.color || item?.course?.color || DEFAULT_EVENT_COLOR,
    recurrence_rule: item?.recurrence_rule ?? "",
  };
}

function eventEnd(v) {
  const end = new Date(`${v.date}T${v.end_time}`);
  if (v.ends_next_day) end.setDate(end.getDate() + 1);
  return end.toISOString();
}

function reminderUnchanged(v, initial) {
  return Boolean(v.reminder_id) && v.reminder_date === initial.reminder_date && v.reminder_time === initial.reminder_time;
}

function validate(kind, v, item, initial) {
  const e = {};
  if (!v.title.trim()) e.title = "Title is required.";
  else if (v.title.length > 200) e.title = "Title must be 200 characters or fewer.";
  if (v.description.length > 2000) e.description = "Description must be 2000 characters or fewer.";
  if (v.course_id === NEW_COURSE && !v.new_course_name.trim()) e.new_course_name = "Course name is required.";

  if (kind === "assignment") {
    if (!v.due_date) e.due_date = "Due date is required.";
    if (!v.due_time) e.due_time = "Due time is required.";
    if (!v.priority) e.priority = "Choose a priority.";
    const hasReminder = v.reminder_date || v.reminder_time;
    if (hasReminder && !item?.is_completed) {
      if (!v.reminder_date || !v.reminder_time) {
        e.reminder_date = "Enter both a reminder date and time, or leave both empty.";
      } else {
        const at = new Date(`${v.reminder_date}T${v.reminder_time}`);
        // An existing reminder that has already passed may be kept as is, but it must still precede the due date.
        if (at <= new Date() && !reminderUnchanged(v, initial)) e.reminder_date = "Reminder time must be in the future.";
        else if (v.due_date && v.due_time && at >= new Date(`${v.due_date}T${v.due_time}`)) {
          e.reminder_date = "Reminder time must be before the due date.";
        }
      }
    }
    if (v.completion_notes.length > 2000) e.completion_notes = "Notes must be 2000 characters or fewer.";
  } else {
    if (!v.event_type) e.event_type = "Choose an event type.";
    if (!v.date) e.date = "Date is required.";
    if (!v.start_time) e.start_time = "Start time is required.";
    if (!v.end_time) e.end_time = "End time is required.";
    else if (v.start_time && !v.ends_next_day && v.end_time <= v.start_time) {
      e.end_time = "End time must be after start time. Tick “Ends the next day” for an overnight event.";
    }
  }
  return e;
}

function ConflictWarning({ conflicts, onSaveAnyway, onCancel, saving }) {
  return (
    <div className="alert alert-warning" role="alert">
      <strong>This time overlaps with:</strong>
      <ul>
        {conflicts.map((c) => (
          <li key={`${c.event_id}-${c.start_at}`}>
            {c.title} ({formatDateTime(c.start_at)})
          </li>
        ))}
      </ul>
      <div className="button-row">
        <button type="button" className="btn" onClick={onCancel}>
          Change time
        </button>
        <button type="button" className="btn btn-primary" onClick={onSaveAnyway} disabled={saving}>
          Save anyway
        </button>
      </div>
    </div>
  );
}

// Shared form for the Add Assignment/Event and Edit Item pages.
export default function ItemForm({ kind, item, courses, onSaved, submitLabel }) {
  const [initial] = useState(() => initialValues(kind, item));
  const [values, setValues] = useState(initial);
  const [colorTouched, setColorTouched] = useState(Boolean(item?.color));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [conflicts, setConflicts] = useState(null);
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(item);
  // Set once a new assignment is saved, so a retry after a reminder error updates it instead of creating a duplicate.
  const createdRef = useRef(null);

  const onChange = (e) => {
    const { name } = e.target;
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setValues((v) => {
      const next = { ...v, [name]: value };
      if (kind === "event" && name === "course_id" && !colorTouched) {
        const course = courses.find((c) => c.course_id === value);
        if (course) next.color = course.color;
      }
      if (kind === "event" && name === "color") setColorTouched(true);
      return next;
    });
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: undefined }));
    if (conflicts && ["date", "start_time", "end_time", "ends_next_day", "recurrence_rule"].includes(name)) setConflicts(null);
  };

  const resolveCourseId = async () => {
    if (values.course_id !== NEW_COURSE) return values.course_id || null;
    const course = await api.createCourse({
      course_name: values.new_course_name.trim(),
      color: values.new_course_color.toUpperCase(),
    });
    courses.push(course);
    setValues((v) => ({ ...v, course_id: course.course_id, new_course_name: "" }));
    return course.course_id;
  };

  const saveAssignment = async () => {
    const body = {
      title: values.title.trim(),
      course_id: await resolveCourseId(),
      due_at: combineDateTime(values.due_date, values.due_time),
      description: values.description.trim() || null,
      priority: Number(values.priority),
    };
    if (item?.is_completed) body.completion_notes = values.completion_notes.trim() || null;
    const existingId = item?.assignment_id ?? createdRef.current?.assignment_id;
    const saved = existingId ? await api.updateAssignment(existingId, body) : await api.createAssignment(body);
    if (!isEdit) createdRef.current = saved;

    if (!saved.is_completed) {
      const reminderAt =
        values.reminder_date && values.reminder_time
          ? combineDateTime(values.reminder_date, values.reminder_time)
          : null;
      if (values.reminder_id && !reminderAt) await api.deleteReminder(values.reminder_id);
      else if (values.reminder_id && reminderAt) {
        if (!reminderUnchanged(values, initial)) await api.updateReminder(values.reminder_id, { scheduled_at: reminderAt });
      } else if (reminderAt) await api.addReminder(saved.assignment_id, { scheduled_at: reminderAt });
    }
    return saved;
  };

  const saveEvent = async (skipConflictCheck) => {
    const timing = {
      start_at: combineDateTime(values.date, values.start_time),
      end_at: eventEnd(values),
      recurrence_rule: values.recurrence_rule || null,
    };
    if (!skipConflictCheck) {
      const result = await api.checkConflicts({
        ...timing,
        ...(isEdit ? { exclude_event_id: item.event_id } : {}),
      });
      if (result.has_conflict) {
        setConflicts(result.conflicts);
        return null;
      }
    }
    const body = {
      title: values.title.trim(),
      event_type: values.event_type,
      course_id: await resolveCourseId(),
      ...timing,
      description: values.description.trim() || null,
      color: values.color.toUpperCase(),
    };
    return isEdit ? api.updateEvent(item.event_id, body) : api.createEvent(body);
  };

  const submit = async (skipConflictCheck = false) => {
    setFormError(null);
    const found = validate(kind, values, item, initial);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    try {
      const saved = kind === "assignment" ? await saveAssignment() : await saveEvent(skipConflictCheck);
      if (saved) {
        setConflicts(null);
        onSaved(saved);
      }
    } catch (err) {
      if (err instanceof ApiError && err.details && typeof err.details === "object") {
        const mapped = {};
        for (const [field, messages] of Object.entries(err.details)) {
          mapped[SERVER_FIELD[field] || field] = [].concat(messages).join(" ");
        }
        setErrors(mapped);
      }
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    submit(false);
  };

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <Field label="Title" htmlFor="title" error={errors.title} required>
        <input
          id="title"
          name="title"
          value={values.title}
          onChange={onChange}
          maxLength={200}
          aria-invalid={Boolean(errors.title)}
          placeholder={kind === "assignment" ? "e.g. Lab 4 report" : "e.g. Shift at the library"}
        />
      </Field>

      {kind === "event" && (
        <Field label="Event type" htmlFor="event_type" error={errors.event_type} required>
          <select id="event_type" name="event_type" value={values.event_type} onChange={onChange}>
            <option value="">Choose a type…</option>
            {EVENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
      )}

      <CourseSelect courses={courses} values={values} errors={errors} onChange={onChange} />

      {kind === "assignment" ? (
        <>
          <div className="field-row">
            <Field label="Due date" htmlFor="due_date" error={errors.due_date} required>
              <input id="due_date" name="due_date" type="date" value={values.due_date} onChange={onChange} />
            </Field>
            <Field label="Due time" htmlFor="due_time" error={errors.due_time} required>
              <input id="due_time" name="due_time" type="time" value={values.due_time} onChange={onChange} />
            </Field>
          </div>
          <fieldset className={`field priority-picker ${errors.priority ? "has-error" : ""}`}>
            <legend>
              Priority<span className="required" aria-hidden="true"> *</span>
            </legend>
            <div className="choice-row">
              {[1, 2, 3].map((p) => (
                <label key={p} className={`choice ${values.priority === String(p) ? "selected" : ""}`}>
                  <input type="radio" name="priority" value={p} checked={values.priority === String(p)} onChange={onChange} />
                  <PriorityBars value={p} /> {PRIORITY_LABELS[p]}
                </label>
              ))}
            </div>
            {errors.priority && (
              <p className="error" role="alert">
                {errors.priority}
              </p>
            )}
          </fieldset>
        </>
      ) : (
        <>
          <Field label="Date" htmlFor="date" error={errors.date} required hint={values.recurrence_rule ? "First occurrence" : undefined}>
            <input id="date" name="date" type="date" value={values.date} onChange={onChange} />
          </Field>
          <div className="field-row">
            <Field label="Start time" htmlFor="start_time" error={errors.start_time} required>
              <input id="start_time" name="start_time" type="time" value={values.start_time} onChange={onChange} />
            </Field>
            <Field label="End time" htmlFor="end_time" error={errors.end_time} required>
              <input id="end_time" name="end_time" type="time" value={values.end_time} onChange={onChange} />
            </Field>
          </div>
          <label className="checkbox-field" htmlFor="ends_next_day">
            <input id="ends_next_day" name="ends_next_day" type="checkbox" checked={values.ends_next_day} onChange={onChange} />
            Ends the next day
          </label>
          <div className="field-row">
            <Field label="Repeats" htmlFor="recurrence_rule">
              <select id="recurrence_rule" name="recurrence_rule" value={values.recurrence_rule} onChange={onChange}>
                {RECURRENCE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Color" htmlFor="color" error={errors.color}>
              <input id="color" name="color" type="color" value={values.color} onChange={onChange} />
            </Field>
          </div>
        </>
      )}

      <Field label="Description" htmlFor="description" error={errors.description} hint="Optional">
        <textarea id="description" name="description" rows={3} value={values.description} onChange={onChange} maxLength={2000} />
      </Field>

      {kind === "assignment" && !item?.is_completed && (
        <div className="field-row">
          <Field
            label="Custom reminder date"
            htmlFor="reminder_date"
            error={errors.reminder_date}
            hint="Optional. An automatic reminder is always set 24 hours before the due date."
          >
            <input id="reminder_date" name="reminder_date" type="date" value={values.reminder_date} onChange={onChange} />
          </Field>
          <Field label="Custom reminder time" htmlFor="reminder_time">
            <input id="reminder_time" name="reminder_time" type="time" value={values.reminder_time} onChange={onChange} />
          </Field>
        </div>
      )}

      {kind === "assignment" && item?.is_completed && (
        <Field label="Completion notes" htmlFor="completion_notes" error={errors.completion_notes} hint="Optional">
          <textarea
            id="completion_notes"
            name="completion_notes"
            rows={3}
            value={values.completion_notes}
            onChange={onChange}
            maxLength={2000}
          />
        </Field>
      )}

      {conflicts && (
        <ConflictWarning
          conflicts={conflicts}
          saving={saving}
          onSaveAnyway={() => submit(true)}
          onCancel={() => setConflicts(null)}
        />
      )}
      {formError && !conflicts && (
        <p className="alert alert-error" role="alert">
          {formError}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
        {saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
