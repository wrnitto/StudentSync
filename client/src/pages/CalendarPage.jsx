import { Link } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import { ErrorMessage, Loading } from "../components/Status.jsx";
import { useApi } from "../components/useApi.js";
import { api } from "../lib/api.js";

export default function CalendarPage() {
  const { data: courses, error, loading } = useApi(() => api.listCourses());

  return (
    <section className="narrow">
      <PageTitle subtitle="Assignments, classes, work shifts and appointments">Calendar</PageTitle>
      <div className="tile-row">
        <Link to="/calendar/weekly" className="tile">
          <strong>Weekly View</strong>
          <span>Your week hour by hour</span>
        </Link>
        <Link to="/calendar/monthly" className="tile">
          <strong>Monthly View</strong>
          <span>The whole month at a glance</span>
        </Link>
      </div>
      <div className="button-row">
        <Link to="/add?type=event" className="btn btn-primary">
          + Add Event
        </Link>
        <Link to="/add?type=assignment" className="btn">
          + Add Assignment
        </Link>
      </div>
      <div className="card">
        <h2>Course Colors</h2>
        {loading && <Loading />}
        <ErrorMessage error={error} />
        {courses &&
          (courses.length === 0 ? (
            <p className="muted">No courses yet. Add one when you create an assignment or event.</p>
          ) : (
            <ul className="legend">
              {courses.map((c) => (
                <li key={c.course_id}>
                  <span className="dot" style={{ background: c.color }} /> {c.course_name}
                </li>
              ))}
            </ul>
          ))}
      </div>
    </section>
  );
}
