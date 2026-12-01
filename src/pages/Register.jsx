import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { AuthField, PasswordFiled } from "../components/AuthLayout";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Register = () => {
  const { user, register } = useAuth();
  const { state } = useLocation();
  const from = state?.from ?? "/account";

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  //   Setelah daftar berhasil, user otomatis login lalu diarahkan ke tujuan
  if (user) return <Navigate to={from} replace />;

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 3) er.name = "Enter your full name.";
    if (!EMAIL_RE.test(form.email.trim()))
      er.email = "Enter a valid email address.";
    if (form.password.length < 8)
      er.password = "Password must be at least 8 characters.";
    if (form.confirm !== form.password) er.confirm = "Password do not match.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }

    setLoading(true);
    const res = await register(form);
    if (!res.ok) {
      setErrors({ email: res.error });
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Join the club."
      subtitle="Create your Eastern Fifty account."
    >
      <form onSubmit={submit} noValidate className="grid gap-5">
        <AuthField
          label="Full name"
          name="name"
          autoComplete="name"
          placeholder="Your name"
          value={form.name}
          onChange={change}
          error={errors.name}
        />
        <AuthField
          label="Email address"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="your@email.com"
          value={form.email}
          onChange={change}
          error={errors.email}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={form.password}
          onChange={change}
          error={errors.password}
        />
        <PasswordField
          label="Confirm password"
          name="confirm"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={form.confirm}
          onChange={change}
          error={errors.confirm}
        />

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 bg-white px-5 py-4 text-[10px] font-medium uppercase text-black transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
        >
          <i aria-hidden className="ri-user-add-line ri-lg"></i>
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <hr className="mt-8 border-zinc-800" />

      <p className="mt-6 text-center text-xs text-zinc-400 md:text-sm">
        Already a member?{" "}
        <Link
          to="/login"
          state={{ from }}
          className="font-semibold text-white underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
      <p className="mt-4 text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-white"
        >
          <i aria-hidden className="ri-arrow-left-line"></i>
          Back to store
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Register;
