import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import * as api from "../services/api";
import { formatRupiah as rupiah } from "../utils/format";
import RegionFields from "../components/RegionFields";

const TABS = [
  { id: "overview", label: "Overview", icon: "ri-layout-grid-line" },
  { id: "orders", label: "My orders", icon: "ri-shopping-bag-3-line" },
  { id: "addresses", label: "Saved addresses", icon: "ri-map-pin-line" },
  { id: "details", label: "Account details", icon: "ri-user-line" },
];

const STATUS_LABEL = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  processing: "Processing",
  shipped: "In transit",
  completed: "Delivered",
  cancelled: "Cancelled",
};

const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const labelCls =
  "text-[10px] font-medium uppercase tracking-wide text-zinc-500";
const fieldCls =
  "mt-2 w-full border border-zinc-300 bg-white px-4 py-3 text-xs md:text-sm text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-black";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/;
const cleanPhone = (p) => p.replace(/[\s-]/g, "");

// Komponen Kecil
const Field = ({ label, name, error, rows, className = "", ...props }) => {
  const Tag = rows ? "textarea" : "input";
  return (
    <div className={className}>
      <label htmlFor={name} className={labelCls}>
        {label}
      </label>
      <Tag
        id={name}
        name={name}
        rows={rows}
        aria-invalid={!!error}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`${fieldCls} ${rows ? "resize-none" : ""} ${error ? "border-red-600" : ""}`}
        {...props}
      />
      {error && (
        <p
          id={`${name}-error`}
          role="alert"
          className="mt-1 text-[10px] md:text-xs text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
};

const ArrowLink = ({ children, onClick, icon = "ri-arrow-right-up-line" }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
  >
    {children} <i aria-hidden className={`${icon} ri-lg`}></i>
  </button>
);

const STATUS_COLOR = {
  pending_payment: "bg-amber-100 text-amber-800",
  paid: "bg-black text-white",
  processing: "bg-purple-100 text-purple-800",
  shipped: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

const StatusBadge = ({ status }) => (
  <span
    className={`inline-block px-3 py-1.5 text-[10px] transition-colors ${STATUS_COLOR[status] ?? STATUS_COLOR.pending_payment}`}
  >
    {STATUS_LABEL[status] ?? STATUS_LABEL.pending_payment}
  </span>
);

const OrdersTable = ({ orders, loading = false, error = "" }) => {
  const navigate = useNavigate();
  if (loading) {
    return (
      <p className="text-xs text-zinc-500 md:text-sm">Loading orders...</p>
    );
  }
  if (error) {
    return (
      <p role="alert" className="text-xs text-red-600 md:text-sm">
        {error}
      </p>
    );
  }
  if (orders.length === 0) {
    return (
      <div className="border border-zinc-300 p-8 text-center">
        <i
          aria-hidden
          className="ri-shopping-bag-line text-5xl leading-none text-zinc-300"
        ></i>
        <p className="mt-4 font-anton text-2xl uppercase leading-none">
          No orders yet.
        </p>
        <p className="mt-3 text-xs md:text-sm text-zinc-600">
          Your first kit is waiting.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-block bg-black px-8 py-4 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 md:text-xs"
        >
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-140 text-left text-xs md:text-sm">
        <thead>
          <tr className="bg-zinc-200 text-[10px] uppercase text-black">
            <th className="px-5 py-4 font-medium">Order</th>
            <th className="px-5 py-4 font-medium">Placed</th>
            <th className="px-5 py-4 font-medium">Status</th>
            <th className="px-5 py-4 font-medium">Total</th>
            <th className="px-5 py-4"></th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const status = o.status ?? "pending_payment";
            const done = status === "completed";
            return (
              <tr
                key={o.number}
                onClick={() => navigate(`/order-success?order=${o.number}`)}
                className="cursor-pointer border-b border-zinc-300 transition-colors hover:bg-zinc-200"
              >
                <td className="px-5 py-5 font-medium">
                  <Link to={`/order-success?order=${o.number}`}>
                    #{o.number}
                  </Link>
                </td>
                <td className="px-5 py-5">{fmtDate(o.createdAt)}</td>
                <td className="px-5 py-5">
                  <StatusBadge status={status} />
                </td>
                <td className="px-5 py-5">{rupiah(o.total)}</td>
                <td className="px-5 py-5 text-right">
                  <Link
                    to={`/tracking?order=${o.number}`}
                    className="inline-flex items-center gap-1 hover:opacity-60"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {done ? "View order" : "Track order"}{" "}
                    <i
                      aria-hidden
                      className="ri-arrow-right-up-line text-sm leading-none"
                    ></i>
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

const AddressLines = ({ a }) => (
  <>
    <p className="text-xs leading-relaxed text-zinc-500 md:text-sm">
      {a.street}
      <br />
      {[a.district, a.city, a.province, a.postal].filter(Boolean).join(", ")}
      <br />
      {a.phone}
    </p>
  </>
);

// Alamat lama (sebelum ada kecamatan) tidak punya districtId: wilayahnya
// dikosongkan supaya pembeli memilih ulang lewat dropdown.
const startForm = (initial) => {
  if (!initial) {
    return {
      name: "",
      phone: "",
      street: "",
      districtId: "",
      district: "",
      city: "",
      province: "",
      postal: "",
      isDefault: false,
    };
  }
  if (initial.districtId) return { ...initial };
  return { ...initial, districtId: "", district: "", city: "", province: "" };
};

// Form Alamat
const AddressForm = ({ initial, onSave, onCancel }) => {
  const [form, setForm] = useState(() => startForm(initial));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const change = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
    setFormError("");
  };

  const changeRegion = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((er) => ({
      ...er,
      province: undefined,
      city: undefined,
      districtId: undefined,
      postal: undefined,
    }));
    setFormError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 3) er.name = "Enter the receiver name.";
    if (!PHONE_RE.test(cleanPhone(form.phone)))
      er.phone = "Enter a valid mobile number, e.g. 0812 3456 7890.";
    if (form.street.trim().length < 10)
      er.street = "Enter the full address (street, number, RT/RW).";
    if (!form.province) er.province = "Select the province.";
    else if (!form.city) er.city = "Select the city or regency.";
    else if (!form.districtId) er.districtId = "Select the district.";
    if (!/^\d{5}$/.test(form.postal.trim()))
      er.postal = "Postal code must be 5 digits.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setSaving(true);
    setFormError("");

    const res = await onSave({
      name: form.name.trim(),
      phone: form.phone.trim(),
      street: form.street.trim(),
      districtId: form.districtId,
      postal: form.postal.trim(),
      isDefault: form.isDefault,
    });

    // Kalau sukses, form langsung ditutup oleh induknya
    if (!res.ok) {
      setFormError(res.error);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="border border-zinc-300 p-6">
      <p className={labelCls}>{initial ? "Edit address" : "New address"}</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Field
          label="Full name"
          name="name"
          value={form.name}
          onChange={change}
          error={errors.name}
          autoComplete="name"
        />
        <Field
          label="WhatsApp number"
          name="phone"
          type="tel"
          inputMode="tel"
          value={form.phone}
          onChange={change}
          error={errors.phone}
          autoComplete="tel"
        />
        <Field
          className="sm:col-span-2"
          label="Address"
          name="street"
          rows={3}
          value={form.street}
          onChange={change}
          error={errors.street}
          placeholder="Street, number, RT/RW, landmark"
        />
        <RegionFields
          value={{ districtId: form.districtId, postal: form.postal }}
          onChange={changeRegion}
          errors={errors}
          labelCls={labelCls}
          fieldCls={fieldCls}
        />
      </div>

      <label className="mt-5 flex items-center gap-2 text-xs md:text-sm">
        <input
          type="checkbox"
          name="isDefault"
          checked={form.isDefault}
          onChange={change}
          className="h-4 w-4 accent-black"
        />
        Set as default address
      </label>

      {formError && (
        <p role="alert" className="mt-4 text-[10px] text-red-600 md:text-xs">
          {formError}
        </p>
      )}

      <div className="mt-6 flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="bg-gray-500 px-6 py-3.5 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 md:text-xs disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save address"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="border border-zinc-300 px-6 py-3.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 md:text-xs"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};

// Form Detail Akun
const DetailsForm = ({ profile, onSave }) => {
  const [form, setForm] = useState({
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
  });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setSaved(false);
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
    setFormError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 3) er.name = "Enter your full name.";
    if (!EMAIL_RE.test(form.email.trim()))
      er.email = "Enter a valid email address.";
    if (!PHONE_RE.test(cleanPhone(form.phone)))
      er.phone = "Enter a valid mobile number, e.g. 0812 3456 7890.";
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setSaving(true);
    setFormError("");
    const res = await onSave({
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
    <form onSubmit={submit} noValidate className="max-w-xl">
      <div className="grid gap-4">
        <Field
          label="Full name"
          name="name"
          value={form.name}
          onChange={change}
          error={errors.name}
          autoComplete="name"
        />
        <Field
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          value={form.email}
          onChange={change}
          error={errors.email}
          autoComplete="email"
        />
        <Field
          label="WhatsApp number"
          name="phone"
          type="tel"
          inputMode="tel"
          value={form.phone}
          onChange={change}
          error={errors.phone}
          autoComplete="tel"
        />
      </div>

      <div className="mt-6 flex items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-10 bg-gray-500 px-6 py-4 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 md:text-xs disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
          <i aria-hidden className="ri-arrow-right-up-line ri-lg"></i>
        </button>

        {saved && (
          <p role="status" className="text-[10px] md:text-xs text-green-600">
            Changes saved.
          </p>
        )}

        {formError && (
          <p role="alert" className="text-[10px] text-red-600 md:text-xs">
            {formError}
          </p>
        )}
      </div>
    </form>
  );
};

const ConfirmDelete = ({ address, busy, onConfirm, onCancel }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
        className="w-full max-w-sm bg-white p-6"
      >
        <div className="flex items-center gap-3">
          <i
            aria-hidden
            className="ri-error-warning-line shrink-0 text-2xl leading-none text-red-600"
          ></i>
          <h3
            id="delete-title"
            className="font-anton text-2xl uppercase leading-none"
          >
            Delete address?
          </h3>
        </div>
        <p
          id="delete-desc"
          className="mt-4 text-xs leading-relaxed text-zinc-600 md:text-sm"
        >
          The address for <b>{address.name}</b> ({address.street}) will be
          permanently deleted.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="px-6 py-3.5 text-[10px] font-medium uppercase bg-black text-white hover:bg-zinc-800 md:text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className=" px-6 py-3.5 text-[10px] font-medium uppercase border border-zinc-300 text-red-600 bg-white hover:bg-red-600 hover:text-white disabled:opacity-50 md:text-xs"
          >
            {busy ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
};

// Konten halaman (hanya dirender kalau user pasti ada)
const AccountContent = ({ user }) => {
  const navigate = useNavigate();
  const { logout, updateProfile } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get("tab"))
    ? params.get("tab")
    : "overview";

  // Tab yang sedang ditampilkan (ikut berubah setelah fade-out selesai)
  const [shownTab, setShownTab] = useState(tab);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (tab === shownTab) return;
    setVisible(false);
    const timer = setTimeout(() => {
      setShownTab(tab);
      setVisible(true);
    }, 200);
    return () => clearTimeout(timer);
  }, [tab, shownTab]);

  const profile = user;
  const [orders, setOrders] = useState([]);
  const [ordersStatus, setOrdersStatus] = useState({
    loading: true,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;

    api
      .getMyOrders()
      .then((list) => {
        if (cancelled) return;
        setOrders(list);
        setOrdersStatus({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setOrdersStatus({ loading: false, error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, []);
  // null = tidak sedang edit, "new" = tambah baru, objek = edit alamat itu
  const [editing, setEditing] = useState(null);

  const [addresses, setAddresses] = useState([]);
  const [addrStatus, setAddrStatus] = useState({ loading: true, error: "" });
  const [retry, setRetry] = useState(0);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    let cancelled = false;

    api
      .getAddresses()
      .then((list) => {
        if (cancelled) return;
        setAddresses(list);
        setAddrStatus({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setAddrStatus({ loading: false, error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, [retry]);

  const retryAddresses = () => {
    setAddrStatus({ loading: true, error: "" });
    setRetry((n) => n + 1);
  };

  const defaultAddress = addresses.find((a) => a.isDefault);
  const firstName = profile.name.split(" ")[0];
  const memberSince = new Date(profile.since).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  const goTab = (id, edit = null) => {
    setEditing(edit);
    setActionError("");
    setParams(id === "overview" ? {} : { tab: id });
  };

  const callAddressApi = async (fn) => {
    setBusy(true);
    try {
      setAddresses(await fn());
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err.status === 0
            ? "Cannot reach the server. Please try again later."
            : err.message,
      };
    } finally {
      setBusy(false);
    }
  };

  const saveAddress = async (addr) => {
    const res = await callAddressApi(() =>
      editing === "new"
        ? api.createAddress(addr)
        : api.updateAddress(editing.id, addr),
    );
    if (res.ok) setEditing(null);
    return res;
  };

  const deleteAddress = async (id) => {
    setActionError("");
    const res = await callAddressApi(() => api.deleteAddress(id));
    if (!res.ok) setActionError(res.error);
  };

  const setDefault = async (id) => {
    setActionError("");
    const res = await callAddressApi(() => api.setDefaultAddress(id));
    if (!res.ok) setActionError(res.error);
  };

  // navigate dulu, baru logout (nanti: logout ke backend)
  const signOut = () => {
    try {
      localStorage.removeItem("ef-last-order");
    } catch {}
    navigate("/login", { replace: true });
    logout();
  };

  return (
    <main className="px-6 py-6 md:px-10">
      {/* Breadcrumb */}
      <nav className="text-xs uppercase tracking-widest text-zinc-500">
        <Link to="/" className="hover:text-black">
          <i className="ri-arrow-left-up-line ri-lg"></i> Home
        </Link>
        <span className="mx-2">/</span>
        <span className="text-black">Account</span>
      </nav>
      {/* Breadcrumb */}

      {/* Header */}
      <h1 className="mt-4 font-anton text-3xl uppercase leading-none md:text-5xl lg:text-6xl">
        Good to see you, {firstName}.
      </h1>
      <p className="mt-2 text-xs md:text-sm text-zinc-600">
        Your corner of the club. All your kit, in one place.
      </p>
      {/* Header */}

      <button
        type="button"
        onClick={signOut}
        className="mt-4 inline-flex items-center gap-1 text-[10px] font-medium uppercase transition-colors hover:text-red-600 md:text-xs lg:hidden"
      >
        <i aria-hidden className="ri-logout-box-line text-sm leading-none"></i>{" "}
        Sign out
      </button>

      <hr className="mt-6 border-zinc-300" />

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
        {/* Sidebar */}
        <aside>
          <ul className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible">
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <li key={t.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => goTab(t.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center justify-between whitespace-nowrap px-3 py-2 md:px-4 md:py-3 text-left text-xs transition-colors capitalize ${active ? "bg-gray-500 text-white" : "hover:bg-zinc-200"}`}
                  >
                    {t.label}
                    {active && (
                      <i
                        aria-hidden
                        className={`${t.icon} ri-lg hidden lg:inline`}
                      ></i>
                    )}
                  </button>
                </li>
              );
            })}

            {user.role === "admin" && (
              <li className="shrink-0">
                <Link
                  to="/admin"
                  className="flex w-full items-center justify-between whitespace-nowrap bg-black px-3 py-2 text-left text-xs text-white transition-colors hover:bg-zinc-800 md:px-4 md:py-3"
                >
                  Admin panel
                  <i
                    aria-hidden
                    className="ri-admin-line ri-lg hidden lg:inline"
                  ></i>
                </Link>
              </li>
            )}
          </ul>

          <hr className="mt-6 hidden border-zinc-300 lg:block" />

          <button
            type="button"
            onClick={signOut}
            className="hidden items-center gap-1 text-[10px] uppercase transition-colors hover:text-red-600 md:text-xs lg:mt-6 lg:inline-flex"
          >
            <i
              aria-hidden
              className="ri-logout-box-line text-sm leading-none"
            ></i>
            Sign out
          </button>
        </aside>
        {/* Sidebar */}

        {/* Konten */}
        <div
          className={`min-w-0 transition-opacity duration-200 ease-in-out ${
            visible ? "opacity-100" : "opacity-0"
          }`}
        >
          {/* Overview */}
          {shownTab === "overview" && (
            <>
              <div className="flex items-center justify-between gap-6 bg-black p-6 text-white md:p-8">
                <div>
                  <h2 className="font-anton text-2xl uppercase leading-none md:text-3xl">
                    One of our own.
                  </h2>
                  <p className="mt-4 text-xs md:text-sm text-zinc-400">
                    Member since {memberSince}. Independent spirit, shared
                    identity.
                  </p>
                </div>
                <p className="hidden shrink-0 font-anton text-2xl uppercase leading-none text-gray-400 sm:block md:text-3xl">
                  Eastern Fifty
                  <br />
                  Social Club
                </p>
              </div>

              <div className="mt-10 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase">
                  Recent orders
                </h2>
                <ArrowLink onClick={() => goTab("orders")}>
                  View all orders
                </ArrowLink>
              </div>
              <div className="mt-4">
                <OrdersTable
                  orders={orders.slice(0, 3)}
                  loading={ordersStatus.loading}
                  error={ordersStatus.error}
                />
              </div>

              <div className="mt-10 grid gap-6 md:grid-cols-2">
                <div className="flex flex-col border border-zinc-300 p-6">
                  <div className="flex items-center justify-between">
                    <p className={labelCls}>Profile details</p>
                    <ArrowLink
                      icon="ri-edit-line"
                      onClick={() => goTab("details")}
                    >
                      Edit
                    </ArrowLink>
                  </div>
                  <p className="mt-6 text-base font-medium md:text-lg">
                    {profile.name}
                  </p>
                  <p className="mt-3 text-xs text-zinc-500 md:text-sm">
                    {profile.email}
                  </p>
                  <p className="mt-2 text-xs text-zinc-500 md:text-sm">
                    {profile.phone}
                  </p>
                </div>

                <div className="flex flex-col border border-zinc-300 p-6">
                  <div className="flex items-center justify-between">
                    <p className={labelCls}>Default address</p>
                    <ArrowLink
                      icon={defaultAddress ? "ri-edit-line" : "ri-add-line"}
                      onClick={() =>
                        defaultAddress
                          ? goTab("addresses", defaultAddress)
                          : goTab("addresses", "new")
                      }
                    >
                      {defaultAddress ? "Edit" : "Add"}
                    </ArrowLink>
                  </div>
                  {defaultAddress ? (
                    <>
                      <p className="mt-6 text-base font-medium md:text-lg">
                        {defaultAddress.name}
                      </p>
                      <div className="mt-3">
                        <AddressLines a={defaultAddress} />
                      </div>
                    </>
                  ) : (
                    <p className="mt-6 text-xs text-zinc-500 md:text-sm">
                      {addrStatus.loading
                        ? "Loading..."
                        : addrStatus.error || "No address saved yet."}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* My Orders */}
          {shownTab === "orders" && (
            <>
              <h2 className="text-xs font-semibold uppercase">My orders</h2>
              <div className="mt-4">
                <OrdersTable
                  orders={orders}
                  loading={ordersStatus.loading}
                  error={ordersStatus.error}
                />
              </div>
            </>
          )}

          {/* Saved Addresses */}
          {shownTab === "addresses" && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase">
                  Saved addresses
                </h2>
                {!editing && (
                  <ArrowLink
                    icon="ri-add-line"
                    onClick={() => setEditing("new")}
                  >
                    Add address
                  </ArrowLink>
                )}
              </div>

              {actionError && (
                <p
                  role="alert"
                  className="mt-4 text-[10px] text-red-600 md:text-xs"
                >
                  {actionError}
                </p>
              )}

              {addrStatus.loading ? (
                <p className="mt-4 text-xs text-zinc-500 md:text-sm">
                  Loading addresses...
                </p>
              ) : addrStatus.error ? (
                <div className="mt-4">
                  <p role="alert" className="text-xs text-red-600 md:text-sm">
                    {addrStatus.error}
                  </p>
                  <button
                    type="button"
                    onClick={retryAddresses}
                    className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
                  >
                    Try again
                  </button>
                </div>
              ) : editing ? (
                <div className="mt-4">
                  <AddressForm
                    key={editing === "new" ? "new" : editing.id}
                    initial={editing === "new" ? null : editing}
                    onSave={saveAddress}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              ) : addresses.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500 md:text-sm">
                  No address saved yet.
                </p>
              ) : (
                <ul className="mt-4 grid gap-6 md:grid-cols-2">
                  {addresses.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-col border border-zinc-300 p-6"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-base font-medium md:text-lg">
                          {a.name}
                        </p>
                        {a.isDefault && (
                          <span className="shrink-0 bg-gray-500 px-3 py-1.5 text-[10px] uppercase text-white">
                            Default
                          </span>
                        )}
                      </div>
                      <div className="mt-3">
                        <AddressLines a={a} />
                      </div>
                      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5 text-[10px] font-medium uppercase md:text-xs">
                        <button
                          type="button"
                          onClick={() => setEditing(a)}
                          className="hover:opacity-60"
                        >
                          Edit <i aria-hidden className="ri-edit-line"></i>
                        </button>
                        {!a.isDefault && (
                          <button
                            type="button"
                            onClick={() => setDefault(a.id)}
                            disabled={busy}
                            className="hover:opacity-60 disabled:opacity-50"
                          >
                            Set As Default <i aria-hidden className="ri-pushpin-line"></i>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setToDelete(a)}
                          disabled={busy}
                          aria-label={`Delete address of ${a.name}`}
                          className="ml-auto text-zinc-500 hover:text-red-600 disabled:opacity-50"
                        >
                          <i
                            aria-hidden
                            className="ri-delete-bin-line text-lg leading-none"
                          ></i>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {/* Account Details */}
          {shownTab === "details" && (
            <>
              <h2 className="text-xs font-semibold uppercase">
                Account details
              </h2>
              <div className="mt-4">
                <DetailsForm profile={profile} onSave={updateProfile} />
              </div>
            </>
          )}
        </div>
        {/* Konten */}
      </div>
      {toDelete && (
        <ConfirmDelete
          address={toDelete}
          busy={busy}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => {
            await deleteAddress(toDelete.id);
            setToDelete(null);
          }}
        />
      )}
    </main>
  );
};

// Wrapper: berhenti lebih awal kalau user sudah null (misal saat logout)
const Account = () => {
  const { user } = useAuth();
  if (!user) return null;
  return <AccountContent user={user} />;
};

export default Account;
