import { useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { AuthField, PasswordField } from "../components/AuthLayout";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const API_URL = import.meta.env.VITE_API_URL;

const GOOGLE_ERRORS = {
  google_failed: "Google sign-in failed. Please try again.",
  google_cancelled: "Google sign-in was cancelled.",
  google_unverified: "Your Google email isn't verified.",
  google_unavailable: "Google sign-in isn't available right now.",
};

const Login = () => {
  const { user, login } = useAuth();
  const { state } = useLocation();
  //  Halaman tujuan setelah login (diisi saat dialihkan dari halaman yang butuh login)
  const from = state?.from ?? "/account";

  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [params] = useSearchParams();
  const [formError, setFormError] = useState(
    GOOGLE_ERRORS[params.get("error")] ?? "",
  );
  const [loading, setLoading] = useState(false);

  //   Sudah login = langsung ke tujuan (juga berlaku setelah login berhasil)
  if (user) return <Navigate to={from} state={state?.fromState} replace />;

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
    setFormError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!EMAIL_RE.test(form.email.trim()))
      er.email = "Enter a valid email address.";
    if (!form.password) er.password = "Enter your password.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }

    setLoading(true);
    const res = await login(form);
    if (!res.ok) {
      setFormError(res.error);
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Member login."
      subtitle="Sign in to your Eastern Fifty account."
    >
      <form onSubmit={submit} noValidate className="grid gap-5">
        <AuthField
          label="Email address"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="new-email"
          placeholder="your@email.com"
          value={form.email}
          onChange={change}
          error={errors.email}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          placeholder="Your password"
          value={form.password}
          onChange={change}
          error={errors.password}
        />

        <div className="-mt-2 flex items-start justify-between gap-4">
          {formError && (
            <p role="alert" className="text-[10px] text-red-400 md:text-xs">
              {formError}
            </p>
          )}
          <Link
            to="/forgot-password"
            className="ml-auto shrink-0 text-[10px] text-zinc-400 underline-offset-4 hover:text-white hover:underline md:text-xs"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 bg-white px-5 py-4 text-[10px] font-medium uppercase text-black transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
        >
          <i aria-hidden className="ri-login-box-line ri-lg"></i>
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <div className="my-6 flex items-center gap-4 text-[10px] uppercase text-zinc-500">
        <span className="h-px flex-1 bg-zinc-800"></span>
        or
        <span className="h-px flex-1 bg-zinc-800"></span>
      </div>

      {/* Button Google */}
      <a
        href={`${API_URL}/auth/google?from=${encodeURIComponent(from)}`}
        className="flex w-full items-center justify-center gap-3 border border-zinc-700 px-5 py-4 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-900 md:text-xs"
      >
        <i aria-hidden className="ri-google-fill ri-lg"></i>
        Continue with Google
      </a>
      {/* Button Google */}

      <hr className="mt-8 border-zinc-800" />

      <p className="mt-6 text-center text-xs text-zinc-400 md:text-sm">
        New member?{" "}
        <Link
          to="/register"
          state={{ from }}
          className="font-semibold text-white underline-offset-4 hover:underline"
        >
          Create account
        </Link>
      </p>
      <p className="mt-4 text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-white"
        >
          <i aria-hidden className="ri-arrow-left-line"></i> Back to store
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
