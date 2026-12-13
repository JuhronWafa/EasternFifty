import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthLayout, { PasswordField } from "../components/AuthLayout";
import * as api from "../services/api";

const ResetPassword = () => {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState("");
  const [loading, setLoading] = useState(false);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
    setFormError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const er = {};
    if (form.password.length < 8 || form.password.length > 72)
      er.password = "Password must be 8 to 72 characters.";
    if (form.confirm !== form.password) er.confirm = "Passwords don't match.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword({ token, password: form.password });
      setDone(res.message);
    } catch (err) {
      setFormError(
        err.status === 0
          ? "Cannot reach the server. Please try again later."
          : err.message,
      );
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthLayout
        title="Link not valid."
        subtitle="This reset link is incomplete."
      >
        <Link
          to="/forgot-password"
          className="text-xs font-semibold text-white underline-offset-4 hover:underline md:text-sm"
        >
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="New password."
      subtitle="Choose a new password for your account."
    >
      {done ? (
        <div>
          <p role="status" className="text-xs text-zinc-300 md:text-sm">
            {done}
          </p>
          <Link
            to="/login"
            className="mt-6 flex w-full items-center justify-center bg-white px-5 py-4 text-[10px] font-medium uppercase text-black transition-opacity hover:opacity-80 md:text-xs"
          >
            Go to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-5">
          <PasswordField
            label="New password"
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
            placeholder="Repeat the password"
            value={form.confirm}
            onChange={change}
            error={errors.confirm}
          />

          {formError && (
            <div role="alert" className="text-[10px] text-red-400 md:text-xs">
              <p>{formError}</p>
              <Link
                to="/forgot-password"
                className="mt-1 inline-block underline-offset-4 hover:underline"
              >
                Request a new link
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 bg-white px-5 py-4 text-[10px] font-medium uppercase text-black transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
          >
            {loading ? "Saving..." : "Save new password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
};

export default ResetPassword;
