import CalendarView from "../components/CalendarView.jsx";
import PageTitle from "../components/PageTitle.jsx";

export default function MonthlyViewPage() {
  return (
    <section>
      <PageTitle>Monthly View</PageTitle>
      <CalendarView view="month" />
    </section>
  );
}
