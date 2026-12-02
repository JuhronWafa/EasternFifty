import { useState } from "react";

const labelCls =
  "text-[10px] font-medium uppercase tracking-wide text-zinc-400";
const fieldCls =
  "mt-1.5 w-full border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs md:text-sm text-white outline-none transition-colors placeholder:text-zinc-500 focus:border-white";

const ErrorText = ({ id, children }) => (
  <p id={id} role="alert" className="mt-1 text-[10px] md:text-xs text-red-400">
    {children}
  </p>
);

// Input teks versi gelap
export const AuthField = ({ label, name, error, className = "", ...props }) => (
  <div className={className}>
    <label htmlFor={name} className={labelCls}>
      {label}
    </label>
    <input
      id={name}
      name={name}
      aria-invalid={!!error}
      aria-describedby={error ? `${name}-error` : undefined}
      className={`${fieldCls} ${error ? "border-red-500" : ""}`}
      {...props}
    />
    {error && <ErrorText id={`${name}-error`}>{error}</ErrorText>}
  </div>
);

// Input password dengan tombol mata
export const PasswordField = ({
  label,
  name,
  error,
  className = "",
  ...props
}) => {
  const [show, setShow] = useState(false);
  return (
    <div className={className}>
      <label htmlFor={name} className={labelCls}>
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={show ? "text" : "password"}
          aria-invalid={!!error}
          aria-describedby={error ? `${name}-error` : undefined}
          className={`${fieldCls} pr-12 ${error ? "border-red-500" : ""}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-4 top-1/2 -translate-y-1/2 mt-0.5 text-zinc-400 hover:text-white"
        >
          <i
            aria-hidden
            className={`${show ? "ri-eye-off-line" : "ri-eye-line"} text-lg leading-none`}
          ></i>
        </button>
      </div>
      {error && <ErrorText id={`${name}-error`}>{error}</ErrorText>}
    </div>
  );
};

// Kerangka halaman login / register
const AuthLayout = ({ title, subtitle, children }) => (
  <main className="flex min-h-dvh items-center justify-center bg-black px-5 py-6 text-white">
    <div className="w-full max-w-md">
      <div className="text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center bg-zinc-900">
          <i aria-hidden className="ri-user-line text-2xl leading-none"></i>
        </span>
        <h1 className="mt-4 font-anton text-3xl uppercase leading-none md:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-xs md:text-sm text-zinc-400">{subtitle}</p>
      </div>

      <div className="mt-5 border border-zinc-800 bg-zinc-950 p-5 md:p-6">
        {children}
      </div>
    </div>
  </main>
);

export default AuthLayout;