import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import * as adminApi from "../../services/adminApi";
import { USE_MOCK } from "../../services/adminApi";
import { FREE_SHIPPING_FROM } from "../../shared/pricing.js";
import { formatRupiah as rupiah } from "../../utils/format";
import AdminPageHeader from "../AdminPageHeader";

const SECTIONS = [
  { id: "profile", label: "Admin profile", icon: "ri-user-line" },
  { id: "store", label: "Store information", icon: "ri-store-2-line" },
  { id: "operations", label: "Operations", icon: "ri-settings-3-line" },
];

const labelCls =
  "text-[10px] font-medium uppercase tracking-wide text-zinc-500";
const fieldCls =
  "mt-2 w-full border border-zinc-300 bg-white px-3 py-2.5 text-xs text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-black disabled:bg-zinc-100 disabled:text-zinc-500 md:text-sm";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/;
const cleanPhone = (p) => p.replace(/[\s-]/g, "");

const errMessage = (err) =>
  err.status === 0
    ? "Cannot reach the server. Please try again later."
    : err.message;

const Field = ({ id, label, error, hint, rows, className = "", ...props }) => {
  const Tag = rows ? "textarea" : "input";
  return (
    <div className={className}>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <Tag
        id={id}
        rows={rows}
        aria-invalid={!!error}
        className={`${fieldCls} ${rows ? "resize-none" : ""} ${error ? "border-red-600" : ""}`}
        {...props}
      />
      {error ? (
        <p role="alert" className="mt-1 text-[10px] text-red-600 md:text-xs">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-[10px] text-zinc-500">{hint}</p>
      )}
    </div>
  );
};

const Card = ({ title, subtitle, children }) => (
  <section className="max-w-2xl border border-zinc-200 bg-stone-50 p-6">
    <h2 className="font-anton text-2xl uppercase leading-none">{title}</h2>
    {subtitle && (
      <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">{subtitle}</p>
    )}
    <div className="mt-6">{children}</div>
  </section>
);

const SaveBar = ({ saving, dirty, saved, error, onDiscard }) => (
  <div className="mt-6 flex flex-wrap items-center gap-3">
    <button
      type="submit"
      disabled={saving || !dirty}
      className="bg-gray-500 px-6 py-3.5 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
    >
      {saving ? "Saving..." : "Save changes"}
    </button>
    {dirty && onDiscard && (
      <button
        type="button"
        onClick={onDiscard}
        disabled={saving}
        className="border border-zinc-300 bg-white px-6 py-3.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 disabled:opacity-50 md:text-xs"
      >
        Discard
      </button>
    )}
    {saved && (
      <p role="status" className="text-[10px] text-green-600 md:text-xs">
        Changes saved.
      </p>
    )}
    {error && (
      <p role="alert" className="text-[10px] text-red-600 md:text-xs">
        {error}
      </p>
    )}
  </div>
);

/* ---------- Admin profile (memakai /auth/me yang sudah ada) ---------- */
const ProfileSection = ({ user, updateProfile }) => {
  const initial = {
    name: user.name ?? "",
    email: user.email ?? "",
    phone: user.phone ?? "",
  };
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setSaved(false);
    setFormError("");
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 3) er.name = "Enter your full name.";
    if (!EMAIL_RE.test(form.email.trim())) er.email = "Enter a valid email address.";
    if (!PHONE_RE.test(cleanPhone(form.phone))) {
      er.phone = "Enter a valid mobile number, e.g. 0812 3456 7890.";
    }
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(`st-${first}`)?.focus();
      return;
    }
    setSaving(true);
    setFormError("");
    const res = await updateProfile({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
    });
    setSaving(false);
    if (res.ok) setSaved(true);
    else if (res.status === 409) setErrors({ email: res.error });
    else setFormError(res.error);
  };

  return (
    <Card title="Admin profile" subtitle="Your personal details and login.">
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="st-name"
            name="name"
            label="Full name"
            value={form.name}
            onChange={change}
            error={errors.name}
            autoComplete="name"
          />
          <Field id="st-role" label="Role" value="Store admin" disabled readOnly />
          <Field
            id="st-email"
            name="email"
            type="email"
            label="Email"
            value={form.email}
            onChange={change}
            error={errors.email}
            autoComplete="email"
          />
          <Field
            id="st-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            label="Phone"
            value={form.phone}
            onChange={change}
            error={errors.phone}
            autoComplete="tel"
          />
        </div>
        <SaveBar
          saving={saving}
          dirty={dirty}
          saved={saved}
          error={formError}
          onDiscard={() => {
            setForm(initial);
            setErrors({});
            setSaved(false);
          }}
        />
      </form>
    </Card>
  );
};

/* ---------- Store information ---------- */
const StoreSection = ({ settings, onSaved }) => {
  const initial = settings.store;
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setSaved(false);
    setFormError("");
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 2) er.name = "Enter the store name.";
    if (!EMAIL_RE.test(form.supportEmail.trim())) {
      er.supportEmail = "Enter a valid email address.";
    }
    if (!PHONE_RE.test(cleanPhone(form.whatsappNumber))) {
      er.whatsappNumber = "Enter a valid mobile number, e.g. 6281234567890.";
    }
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(`st-${first}`)?.focus();
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const next = await adminApi.updateSettings({
        store: {
          name: form.name.trim(),
          supportEmail: form.supportEmail.trim(),
          whatsappNumber: cleanPhone(form.whatsappNumber),
          address: form.address.trim(),
        },
      });
      onSaved(next);
      setForm(next.store);
      setSaved(true);
    } catch (err) {
      setFormError(errMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="Store information"
      subtitle="The contact details customers see when they need help or send a payment proof."
    >
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="st-name"
            name="name"
            label="Store name"
            value={form.name}
            onChange={change}
            error={errors.name}
          />
          <Field
            id="st-supportEmail"
            name="supportEmail"
            type="email"
            label="Support email"
            value={form.supportEmail}
            onChange={change}
            error={errors.supportEmail}
          />
          <Field
            id="st-whatsappNumber"
            name="whatsappNumber"
            type="tel"
            inputMode="tel"
            label="WhatsApp number"
            hint="Where customers send payment proof."
            value={form.whatsappNumber}
            onChange={change}
            error={errors.whatsappNumber}
            className="sm:col-span-2"
          />
          <Field
            id="st-address"
            name="address"
            label="Address"
            rows={3}
            value={form.address}
            onChange={change}
            className="sm:col-span-2"
          />
        </div>
        <SaveBar
          saving={saving}
          dirty={dirty}
          saved={saved}
          error={formError}
          onDiscard={() => {
            setForm(initial);
            setErrors({});
            setSaved(false);
          }}
        />
      </form>
    </Card>
  );
};

/* ---------- Operations ---------- */
const OperationsSection = ({ settings, onSaved, reloadSummary }) => {
  const initial = String(settings.operations.lowStockLimit);
  const [limit, setLimit] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");

  const dirty = limit !== initial;

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{1,3}$/.test(limit) || Number(limit) > 100) {
      setError("Enter a whole number from 0 to 100.");
      document.getElementById("st-limit")?.focus();
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const next = await adminApi.updateSettings({
        operations: { lowStockLimit: Number(limit) },
      });
      onSaved(next);
      setLimit(String(next.operations.lowStockLimit));
      setSaved(true);
      reloadSummary();
    } catch (err) {
      setFormError(errMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="Operations"
      subtitle="Rules that affect how the admin warns you."
    >
      <form onSubmit={submit} noValidate>
        <Field
          id="st-limit"
          label="Low stock limit"
          hint="A size counts as low when it has this many units or fewer."
          inputMode="numeric"
          value={limit}
          onChange={(e) => {
            setLimit(e.target.value.replace(/\D/g, "").slice(0, 3));
            setError("");
            setSaved(false);
            setFormError("");
          }}
          error={error}
          className="max-w-xs"
        />
        <SaveBar
          saving={saving}
          dirty={dirty}
          saved={saved}
          error={formError}
          onDiscard={() => {
            setLimit(initial);
            setError("");
            setSaved(false);
          }}
        />
      </form>

      <dl className="mt-8 space-y-4 border-t border-zinc-200 pt-6 text-xs">
        <div>
          <dt className={labelCls}>Free shipping</dt>
          <dd className="mt-1">
            Regular shipping is free from {rupiah(FREE_SHIPPING_FROM)}.
          </dd>
          <p className="mt-0.5 text-[10px] text-zinc-500">
            Set in the shared pricing rules, not editable here.
          </p>
        </div>
        <div>
          <dt className={labelCls}>Unpaid orders</dt>
          <dd className="mt-1">Cancelled automatically after 24 hours.</dd>
          <p className="mt-0.5 text-[10px] text-zinc-500">
            Fixed by the system, not editable here.
          </p>
        </div>
      </dl>
    </Card>
  );
};

const AdminSettings = () => {
  const { reloadSummary } = useOutletContext();
  const { user, updateProfile } = useAuth();
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.some((s) => s.id === params.get("section"))
    ? params.get("section")
    : "profile";

  const [settings, setSettings] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getSettings()
      .then((s) => {
        if (cancelled) return;
        setSettings(s);
        setState({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  if (!user) return null;

  const needsSettings = section !== "profile";

  return (
    <>
      <AdminPageHeader
        section="Settings"
        title="Admin settings."
        subtitle="Manage your admin profile, store information and operations."
      >
        {USE_MOCK && (
          <span className="bg-zinc-200 px-3 py-1.5 text-[10px] uppercase text-zinc-600">
            Sample data
          </span>
        )}
      </AdminPageHeader>

      <div className="mt-8 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Settings sections">
          <ul className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible lg:border lg:border-zinc-200 lg:bg-stone-50 lg:p-2">
            {SECTIONS.map((s) => {
              const active = section === s.id;
              return (
                <li key={s.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setParams(s.id === "profile" ? {} : { section: s.id })}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center gap-3 whitespace-nowrap px-3 py-3 text-left text-xs transition-colors ${
                      active ? "bg-gray-500 text-white" : "hover:bg-zinc-200"
                    }`}
                  >
                    <i aria-hidden className={`${s.icon} text-base leading-none`}></i>
                    {s.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {section === "profile" && (
            <ProfileSection key={user.id ?? user.email} user={user} updateProfile={updateProfile} />
          )}

          {needsSettings && state.loading && (
            <p className="text-xs text-zinc-500 md:text-sm">Loading settings...</p>
          )}

          {needsSettings && state.error && (
            <div>
              <p role="alert" className="text-xs text-red-600 md:text-sm">
                {state.error}
              </p>
              <button
                type="button"
                onClick={() => {
                  setState({ loading: true, error: "" });
                  setRetry((n) => n + 1);
                }}
                className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
              >
                Try again
              </button>
            </div>
          )}

          {section === "store" && settings && (
            <StoreSection settings={settings} onSaved={setSettings} />
          )}
          {section === "operations" && settings && (
            <OperationsSection
              settings={settings}
              onSaved={setSettings}
              reloadSummary={reloadSummary}
            />
          )}
        </div>
      </div>
    </>
  );
};

export default AdminSettings;