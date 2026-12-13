import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout, { AuthField } from "../components/AuthLayout";
import * as api from "../services/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COOLDOWN_KEY = "ef-forgot-cooldown";
const COOLDOWN_SECONDS = 60;

// Jeda tersimpan di browser supaya tetap berlaku setelah halaman di-refresh
const readCooldown = () => {
  try {
    const data = JSON.parse(localStorage.getItem(COOLDOWN_KEY));
    return data && data.until > Date.now() ? data : null;
  } catch {
    return null;
  }
};

const writeCooldown = (email) => {
  try {
    localStorage.setItem(
      COOLDOWN_KEY,
      JSON.stringify({ email, until: Date.now() + COOLDOWN_SECONDS * 1000 }),
    );
  } catch {
    // abaikan
  }
};

const ForgotPassword = () => {
  const [cooldown, setCooldown] = useState(readCooldown);
  const [email, setEmail] = useState(() => cooldown?.email ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const clean = email.trim().toLowerCase();
  const remaining =
    cooldown && cooldown.email === clean
      ? Math.max(0, Math.ceil((cooldown.until - now) / 1000))
      : 0;
  const waiting = remaining > 0;

  // Hitung mundur setiap detik selama masih menunggu
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const submit = async (e) => {
    e.preventDefault();
    if (loading || waiting) return;
    if (!EMAIL_RE.test(clean)) {
      setError("Enter a valid email address.");
      document.getElementById("email")?.focus();
      return;
    }
    setLoading(true);
    setError("");
    try {
      await api.forgotPassword(clean);
      writeCooldown(clean);
      setCooldown({
        email: clean,
        until: Date.now() + COOLDOWN_SECONDS * 1000,
      });
      setNow(Date.now());
    } catch (err) {
      setError(
        err.status === 0
          ? "Cannot reach the server. Please try again later."
          : err.message,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot password?"
      subtitle="Enter your email and we'll send you a reset link."
    >
      <form onSubmit={submit} noValidate className="grid gap-5">
        <AuthField
          label="Email address"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          error={error}
        />

        {waiting && (
          <p role="status" className="text-xs text-zinc-300 md:text-sm">
            If that email is registered, we've sent a link to reset your
            password. The link is valid for 60 minutes. Check your spam folder
            if you don't see it.
          </p>
        )}

        <button
          type="submit"
          disabled={loading || waiting}
          className="flex w-full items-center justify-center gap-2 bg-white px-5 py-4 text-[10px] font-medium uppercase text-black transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
        >
          {loading
            ? "Sending..."
            : waiting
              ? `Send again in ${remaining}s`
              : cooldown && cooldown.email === clean
                ? "Send again"
                : "Send reset link"}
        </button>
      </form>

      <hr className="mt-8 border-zinc-800" />
      <p className="mt-6 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-white"
        >
          <i aria-hidden className="ri-arrow-left-line"></i> Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default ForgotPassword;
