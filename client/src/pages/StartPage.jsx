import { Link, Navigate, useLocation } from "react-router-dom";
import PageTitle from "../components/PageTitle.jsx";
import { useAuth } from "../lib/auth.jsx";

export default function StartPage() {
  const { isLoggedIn } = useAuth();
  const { state } = useLocation();
  if (isLoggedIn && !state?.loggedOut) return <Navigate to="/dashboard" replace />;
  return (
    <section className="start">
      <PageTitle subtitle="Assignments, classes, work shifts and reminders in one place.">StudentSync</PageTitle>
      <ul className="feature-list">
        <li>See what is due next, sorted by priority</li>
        <li>Plan your week and month on one calendar</li>
        <li>Get reminded 24 hours before every deadline</li>
      </ul>
      <div className="button-stack">
        <Link to="/login" className="btn btn-primary btn-block">
          Log In
        </Link>
        <Link to="/create-account" className="btn btn-block">
          Create Account
        </Link>
      </div>
    </section>
  );
}
