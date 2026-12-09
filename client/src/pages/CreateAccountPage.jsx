import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Field from "../components/Field.jsx";
import PageTitle from "../components/PageTitle.jsx";
import { useAuth } from "../lib/auth.jsx";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SPECIAL_RE = /[^A-Za-z0-9]/;

export default function CreateAccountPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ display_name: "", email: "", password: "", confirm: "" });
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
    if (values.display_name.length > 100) found.display_name = "Name must be 100 characters or fewer.";
    if (!values.email.trim()) found.email = "Email is required.";
    else if (!EMAIL_RE.test(values.email.trim())) found.email = "Enter a valid email address.";
    if (!values.password) found.password = "Password is required.";
    else if (values.password.length < 6) found.password = "Password must be at least 6 characters.";
    else if (values.password.length > 72) found.password = "Password must be 72 characters or fewer.";
    else if (!SPECIAL_RE.test(values.password)) found.password = "Password must include at least one special character (e.g. ! @ # $).";
    if (values.confirm !== values.password) found.confirm = "Passwords do not match.";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await register({
        email: values.email.trim(),
        password: values.password,
        display_name: values.display_name.trim() || null,
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setFormError(err.message);
      setSaving(false);
    }
  };

  return (
    <section className="narrow">
      <PageTitle>Create Account</PageTitle>
      <form className="card form" onSubmit={onSubmit} noValidate>
        <Field label="Name" htmlFor="display_name" error={errors.display_name} hint="Optional">
          <input id="display_name" name="display_name" autoComplete="name" value={values.display_name} onChange={onChange} maxLength={100} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email} required>
          <input id="email" name="email" type="email" autoComplete="email" value={values.email} onChange={onChange} aria-invalid={Boolean(errors.email)} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} required hint="At least 6 characters, including a special character (e.g. ! @ # $)">
          <input id="password" name="password" type="password" autoComplete="new-password" value={values.password} onChange={onChange} aria-invalid={Boolean(errors.password)} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm} required>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" value={values.confirm} onChange={onChange} aria-invalid={Boolean(errors.confirm)} />
        </Field>
        {formError && (
          <p className="alert alert-error" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving ? "Creating account…" : "Create Account"}
        </button>
      </form>
      <p className="center muted">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </section>
  );
}
