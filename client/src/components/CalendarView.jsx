import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { toCalendarEvents } from "../lib/recurrence.js";
import { ErrorMessage, Loading } from "./Status.jsx";
import { useApi } from "./useApi.js";
import { editPath, taskPath } from "../lib/paths.js";

// Shared calendar for the Monthly View and Weekly View pages.
export default function CalendarView({ view }) {
  const navigate = useNavigate();
  const { data, error, loading } = useApi(() => Promise.all([api.listAssignments("all"), api.listEvents()]));
  const isWeek = view === "week";

  return (
    <>
      <div className="segmented" aria-label="Calendar view">
        <Link to="/calendar/weekly" className={isWeek ? "active" : ""} aria-current={isWeek ? "page" : undefined}>
          Weekly
        </Link>
        <Link to="/calendar/monthly" className={!isWeek ? "active" : ""} aria-current={!isWeek ? "page" : undefined}>
          Monthly
        </Link>
      </div>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {data && (
        <div className="card calendar">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, rrulePlugin]}
            initialView={isWeek ? "timeGridWeek" : "dayGridMonth"}
            headerToolbar={{ left: "prev,next today", center: "title", right: "" }}
            events={toCalendarEvents(data[0], data[1])}
            eventClick={({ event, jsEvent }) => {
              jsEvent.preventDefault();
              const { kind, id } = event.extendedProps;
              navigate(kind === "assignment" ? taskPath(id) : editPath("event", id));
            }}
            height="auto"
            scrollTime="08:00:00"
            dayMaxEvents={3}
            nowIndicator
          />
        </div>
      )}
    </>
  );
}
