import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { errorMessage } from "../api/client";
import { BookOpenIcon, EyeIcon, GraduationCapIcon } from "../components/Icons";
import { Alert, Container } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { ROLE_LABELS } from "../utils/permissions";

const REMEMBER_KEY = "skillswap_remember_email";
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export default function Login() {
  const { login, chooseProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // controlled form: React state is the single source of truth for the inputs
  const [form, setForm] = useState(() => ({ email: localStorage.getItem(REMEMBER_KEY) || "", password: "" }));
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(() => Boolean(localStorage.getItem(REMEMBER_KEY)));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [profiles, setProfiles] = useState(null); // more than one profile for this email

  function goToStart(user) {
    const from = location.state?.from;
    navigate(from || (user.role === "admin" ? "/admin" : "/dashboard"), { replace: true });
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => ({ ...e, [name]: "" }));
  }

  function validate() {
    const found = {};
    if (!form.email.trim()) found.email = "Please enter your email.";
    else if (!EMAIL_PATTERN.test(form.email.trim())) found.email = "Please enter a valid email address.";
    if (!form.password) found.password = "Please enter your password.";
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");
    if (!validate()) return;

    if (remember) localStorage.setItem(REMEMBER_KEY, form.email.trim());
    else localStorage.removeItem(REMEMBER_KEY);

    setSubmitting(true);
    try {
      const result = await login(form.email.trim(), form.password);
      if (result.chooseProfile) setProfiles(result.chooseProfile);
      else goToStart(result.user);
    } catch (err) {
      setServerError(errorMessage(err, "Login failed."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChoose(id) {
    setSubmitting(true);
    try {
      goToStart(await chooseProfile(id));
    } catch (err) {
      setServerError(errorMessage(err, "Please login again."));
      setProfiles(null);
    } finally {
      setSubmitting(false);
    }
  }

  if (profiles) {
    return (
      <Container className="max-w-md">
        <div className="card text-center">
          <h1 className="text-headline-md">Choose a profile</h1>
          <p className="mt-2 mb-6 text-body-sm text-on-surface-variant">This email has more than one profile. Continue as:</p>
          <div className="flex flex-col gap-3">
            {profiles.map((profile) => (
              <button key={profile.id} className="btn btn-primary py-3" disabled={submitting} onClick={() => handleChoose(profile.id)}>
                {profile.role === "teacher" ? <BookOpenIcon size={18} /> : <GraduationCapIcon size={18} />}
                <span>Continue as {ROLE_LABELS[profile.role]}</span>
              </button>
            ))}
            <button className="btn btn-ghost" onClick={() => setProfiles(null)}>
              Back
            </button>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container className="max-w-md">
      <form onSubmit={handleSubmit} noValidate className="card">
        <h1 className="text-center text-headline-lg">Welcome back</h1>
        <p className="mt-1 mb-6 text-center text-body-sm text-on-surface-variant">Sign in to your SkillSwap account</p>

        <Alert className="mb-4">{serverError}</Alert>

        <div className="mb-4">
          <label htmlFor="email" className="label">
            Email Address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            className={`input ${errors.email ? "input-error" : ""}`}
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <p className="mt-1 text-body-sm font-medium text-error">{errors.email}</p>}
        </div>

        <div className="mb-4">
          <label htmlFor="password" className="label">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              className={`input pr-11 ${errors.password ? "input-error" : ""}`}
              value={form.password}
              onChange={handleChange}
              aria-invalid={Boolean(errors.password)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="btn btn-ghost absolute top-1/2 right-1 size-8 -translate-y-1/2 p-0"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              <EyeIcon size={16} off={showPassword} />
            </button>
          </div>
          {errors.password && <p className="mt-1 text-body-sm font-medium text-error">{errors.password}</p>}
        </div>

        <label className="mb-5 flex items-center gap-2 text-body-sm text-on-surface-variant">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-primary" />
          Remember my email
        </label>

        <button className="btn btn-primary w-full py-3" disabled={submitting}>
          {submitting ? "Signing in..." : "Sign in"}
        </button>

        <p className="mt-5 text-center text-body-sm text-on-surface-variant">
          Don&rsquo;t have an account?{" "}
          <Link to="/register" className="link">
            Register here
          </Link>
        </p>
      </form>
    </Container>
  );
}
