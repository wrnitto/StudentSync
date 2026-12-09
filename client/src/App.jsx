import { Navigate, Route, Routes, useParams, useSearchParams } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import StartPage from "./pages/StartPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import CreateAccountPage from "./pages/CreateAccountPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import AddItemPage from "./pages/AddItemPage.jsx";
import EditItemPage from "./pages/EditItemPage.jsx";
import TaskListPage from "./pages/TaskListPage.jsx";
import CompletedWorkPage from "./pages/CompletedWorkPage.jsx";
import CoursesPage from "./pages/CoursesPage.jsx";
import MonthlyViewPage from "./pages/MonthlyViewPage.jsx";
import WeeklyViewPage from "./pages/WeeklyViewPage.jsx";
import { editPath } from "./lib/paths.js";

// Routes follow the Specification 3 navigation plan. Calendar opens Weekly View directly, and the
// Task Details page is removed: old details links open the Edit Item page instead.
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
          <Route path="/tasks/details" element={<TaskDetailsRedirect />} />
          <Route path="/tasks/:id" element={<LegacyTaskRedirect />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/calendar" element={<WeeklyViewPage />} />
          <Route path="/calendar/weekly" element={<WeeklyViewPage />} />
          <Route path="/calendar/monthly" element={<MonthlyViewPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function TaskDetailsRedirect() {
  const [params] = useSearchParams();
  return <Navigate to={editPath("assignment", params.get("id"))} replace />;
}

function LegacyTaskRedirect() {
  const { id } = useParams();
  return <Navigate to={editPath("assignment", id)} replace />;
}

function LegacyEditRedirect() {
  const { kind, id } = useParams();
  return <Navigate to={editPath(kind, id)} replace />;
}
