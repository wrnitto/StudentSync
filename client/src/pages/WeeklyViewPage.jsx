import CalendarView from "../components/CalendarView.jsx";
import PageTitle from "../components/PageTitle.jsx";

export default function WeeklyViewPage() {
  return (
    <section>
      <PageTitle>Weekly View</PageTitle>
      <CalendarView view="week" />
    </section>
  );
}
