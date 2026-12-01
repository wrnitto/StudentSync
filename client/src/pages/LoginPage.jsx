import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Field from "../components/Field.jsx";
import PageTitle from "../components/PageTitle.jsx";
import { useAuth } from "../lib/auth.jsx";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const onChange = (e) => {
    setValues({ ...values, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!values.email.trim()) found.email = "Email is required.";
    else if (!EMAIL_RE.test(values.email.trim())) found.email = "Enter a valid email address.";
    if (!values.password) found.password = "Password is required.";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await login({ email: values.email.trim(), password: values.password });
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setFormError(err.message);
      setSaving(false);
    }
  };

  return (
    <section className="narrow">
      <PageTitle>Log In</PageTitle>
      {location.state?.message && <p className="alert alert-info">{location.state.message}</p>}
      <form className="card form" onSubmit={onSubmit} noValidate>
        <Field label="Email" htmlFor="email" error={errors.email} required>
          <input id="email" name="email" type="email" autoComplete="email" value={values.email} onChange={onChange} aria-invalid={Boolean(errors.email)} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} required>
          <input id="password" name="password" type="password" autoComplete="current-password" value={values.password} onChange={onChange} aria-invalid={Boolean(errors.password)} />
        </Field>
        {formError && (
          <p className="alert alert-error" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving ? "Logging in…" : "Log In"}
        </button>
      </form>
      <p className="center muted">
        New to StudentSync? <Link to="/create-account">Create an account</Link>
      </p>
    </section>
  );
}
