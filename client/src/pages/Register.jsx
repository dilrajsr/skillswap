import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage, fieldErrors } from "../api/client";
import { BookOpenIcon, EyeIcon, GraduationCapIcon } from "../components/Icons";
import { Alert, Container } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const ROLES = [
  { value: "learner", Icon: GraduationCapIcon, title: "Learner", text: "Find tutors and join live sessions" },
  { value: "teacher", Icon: BookOpenIcon, title: "Teacher", text: "Teach skills and host video calls" },
];

// checks every field and returns { field: message } for the ones that are wrong
function validateForm(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Please enter your name.";
  else if (form.name.trim().length > 60) errors.name = "Name can be at most 60 characters.";
  if (!form.email.trim()) errors.email = "Please enter your email.";
  else if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = "Please enter a valid email address.";
  if (form.password.length < 6) errors.password = "Password must be at least 6 characters.";
  if (form.confirm !== form.password) errors.confirm = "The passwords don't match.";
  return errors;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", role: "learner" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    const next = { ...form, [name]: value };
    setForm(next);
    if (touched[name]) setErrors(validateForm(next));
  }

  function handleBlur(event) {
    setTouched((t) => ({ ...t, [event.target.name]: true }));
    setErrors(validateForm(form));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");
    const found = validateForm(form);
    setErrors(found);
    setTouched({ name: true, email: true, password: true, confirm: true });
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const { confirm, ...data } = form;
      await register({ ...data, name: data.name.trim(), email: data.email.trim() });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      setServerError(errorMessage(err, "Could not create the account."));
    } finally {
      setSubmitting(false);
    }
  }

  const field = (name, label, type, placeholder, autoComplete, isPassword = false) => {
    const error = touched[name] ? errors[name] : "";
    const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;
    return (
      <div className="mb-4">
        <label htmlFor={name} className="label">
          {label}
        </label>
        <div className="relative">
          <input
            id={name}
            name={name}
            type={resolvedType}
            placeholder={placeholder}
            autoComplete={autoComplete}
            value={form[name]}
            onChange={handleChange}
            onBlur={handleBlur}
            className={`input ${isPassword ? "pr-11" : ""} ${error ? "input-error" : ""}`}
            aria-invalid={Boolean(error)}
          />
          {isPassword && name === "password" && (
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="btn btn-ghost absolute top-1/2 right-1 size-8 -translate-y-1/2 p-0"
              aria-label={showPassword ? "Hide passwords" : "Show passwords"}
            >
              <EyeIcon size={16} off={showPassword} />
            </button>
          )}
        </div>
        {error && <p className="mt-1 text-body-sm font-medium text-error">{error}</p>}
      </div>
    );
  };

  return (
    <Container className="max-w-lg">
      <form onSubmit={handleSubmit} noValidate className="card">
        <h1 className="text-center text-headline-lg">Create your account</h1>
        <p className="mt-1 mb-6 text-center text-body-sm text-on-surface-variant">Join the peer-to-peer skill community</p>

        <Alert className="mb-4">{serverError}</Alert>

        {field("name", "Full name", "text", "Alex Rivera", "name")}
        {field("email", "Email address", "email", "name@example.com", "email")}
        <div className="grid gap-x-4 sm:grid-cols-2">
          {field("password", "Password", "password", "Min 6 characters", "new-password", true)}
          {field("confirm", "Confirm password", "password", "Type it again", "new-password", true)}
        </div>

        <fieldset className="mb-2">
          <legend className="label">I want to join as a...</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLES.map((role) => {
              const RoleIcon = role.Icon;
              const selected = form.role === role.value;
              return (
                <label
                  key={role.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors duration-120 ease-state-change ${
                    selected ? "border-primary bg-primary-container/50 ring-1 ring-primary" : "border-outline-variant bg-surface-container-lowest hover:border-outline"
                  }`}
                >
                  <input type="radio" name="role" value={role.value} checked={selected} onChange={handleChange} className="sr-only" />
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-xs ${selected ? "bg-primary text-on-primary" : "bg-surface-container-low text-on-surface-variant"}`}>
                    <RoleIcon size={17} />
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-on-surface">{role.title}</span>
                    <span className="block text-xs text-on-surface-variant">{role.text}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <p className="mb-5 text-xs text-on-surface-variant">Note: You can register twice with the same email to keep both a Teacher and a Learner profile.</p>

        <button className="btn btn-primary w-full py-3" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </button>

        <p className="mt-5 text-center text-body-sm text-on-surface-variant">
          Already have an account?{" "}
          <Link to="/login" className="link">
            Log in here
          </Link>
        </p>
      </form>
    </Container>
  );
}
