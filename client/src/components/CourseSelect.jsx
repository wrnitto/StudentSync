import Field from "./Field.jsx";

export const NEW_COURSE = "__new__";

// Course picker with an option to create a new course (name + color) inline.
export default function CourseSelect({ courses, values, errors, onChange }) {
  return (
    <>
      <Field label="Course" htmlFor="course_id" error={errors.course_id} hint="Optional">
        <select id="course_id" name="course_id" value={values.course_id} onChange={onChange}>
          <option value="">No course</option>
          {courses.map((c) => (
            <option key={c.course_id} value={c.course_id}>
              {c.course_name}
            </option>
          ))}
          <option value={NEW_COURSE}>+ New course…</option>
        </select>
      </Field>
      {values.course_id === NEW_COURSE && (
        <div className="field-row">
          <Field label="New course name" htmlFor="new_course_name" error={errors.new_course_name} required>
            <input
              id="new_course_name"
              name="new_course_name"
              value={values.new_course_name}
              onChange={onChange}
              maxLength={100}
              placeholder="e.g. CSCI 430 Software Engineering"
            />
          </Field>
          <Field label="Course color" htmlFor="new_course_color" error={errors.new_course_color} required>
            <input
              id="new_course_color"
              name="new_course_color"
              type="color"
              value={values.new_course_color}
              onChange={onChange}
            />
          </Field>
        </div>
      )}
    </>
  );
}
