import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth.jsx";

export default function Layout() {
  const { isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    navigate("/", { replace: true, state: { loggedOut: true } });
    await logout();
  };

  return (
    <div className="app">
      <header className="app-header">
        <NavLink to={isLoggedIn ? "/dashboard" : "/"} className="brand">
          StudentSync
        </NavLink>
        {isLoggedIn ? (
          <nav className="main-nav" aria-label="Main">
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/tasks" end>Task List</NavLink>
            <NavLink to="/calendar">Calendar</NavLink>
            <NavLink to="/courses">Courses</NavLink>
            <NavLink to="/add">+ Add</NavLink>
            <button type="button" className="link-button" onClick={handleLogout}>
              Log Out
            </button>
          </nav>
        ) : (
          <nav className="main-nav" aria-label="Account">
            <NavLink to="/login">Log In</NavLink>
            <NavLink to="/create-account">Create Account</NavLink>
          </nav>
        )}
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
