import { Navigate, Route, Routes, useParams } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import StartPage from "./pages/StartPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import CreateAccountPage from "./pages/CreateAccountPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import AddItemPage from "./pages/AddItemPage.jsx";
import EditItemPage from "./pages/EditItemPage.jsx";
import TaskListPage from "./pages/TaskListPage.jsx";
import TaskDetailsPage from "./pages/TaskDetailsPage.jsx";
import CompletedWorkPage from "./pages/CompletedWorkPage.jsx";
import CalendarPage from "./pages/CalendarPage.jsx";
import MonthlyViewPage from "./pages/MonthlyViewPage.jsx";
import WeeklyViewPage from "./pages/WeeklyViewPage.jsx";
import { editPath, taskPath } from "./lib/paths.js";

// Routes map 1:1 to the hand-drawn site map (see client/README.md).
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<StartPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/create-account" element={<CreateAccountPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/add" element={<AddItemPage />} />
          <Route path="/edit" element={<EditItemPage />} />
          <Route path="/edit/:kind/:id" element={<LegacyEditRedirect />} />
          <Route path="/tasks" element={<TaskListPage />} />
          <Route path="/tasks/completed" element={<CompletedWorkPage />} />
          <Route path="/tasks/details" element={<TaskDetailsPage />} />
          <Route path="/tasks/:id" element={<LegacyTaskRedirect />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/calendar/monthly" element={<MonthlyViewPage />} />
          <Route path="/calendar/weekly" element={<WeeklyViewPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function LegacyTaskRedirect() {
  const { id } = useParams();
  return <Navigate to={taskPath(id)} replace />;
}

function LegacyEditRedirect() {
  const { kind, id } = useParams();
  return <Navigate to={editPath(kind, id)} replace />;
}
