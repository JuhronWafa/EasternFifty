import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import * as api from "../services/api";
import { formatRupiah as rupiah } from "../utils/format";
import RegionFields, { SelectField } from "../components/RegionFields";

const FREE_SHIPPING_FROM = 500000;
const SHIPPING_FEE = 20000;
const EXPRESS_FEE = 30000;
const DISCOUNT_CODES = { EASTERN10: 0.1, EASTERN20: 0.2 };

const PAYMENTS = [
  { id: "jago", title: "Jago", desc: "Transfer to our Jago account" },
  { id: "gopay", title: "Gopay", desc: "Send to our Gopay number" },
  {
    id: "qris",
    title: "QRIS",
    desc: "Scan with any banking or e-wallet app  ",
  },
];

const labelCls = "text-[10px] font-medium uppercase tracking-wide text-black";
const fieldCls =
  "w-full border border-zinc-300 bg-white px-4 py-2 text-[10px] md:text-xs text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-black/50";

const EMPTY_FORM = {
  email: "",
  phone: "",
  name: "",
  address: "",
  districtId: "",
  province: "",
  city: "",
  district: "",
  postal: "",
  note: "",
};

// Bagian alamat saja: dipakai untuk mengosongkan saat memilih "New address"
const EMPTY_ADDRESS = {
  address: "",
  districtId: "",
  province: "",
  city: "",
  district: "",
  postal: "",
};

// Isi form dari alamat tersimpan di Account
const fromAddress = (a) => ({
  name: a.name,
  phone: a.phone,
  address: a.street,
  // Alamat lama (dibuat sebelum ada kecamatan) tidak punya districtId:
  // wilayahnya dikosongkan supaya pembeli memilih ulang lewat dropdown.
  districtId: a.districtId ?? "",
  province: a.districtId ? a.province : "",
  city: a.districtId ? a.city : "",
  district: a.districtId ? a.district : "",
  postal: a.postal,
});

// Lengkapi kontak dari akun, tanpa menimpa yang sudah diisi pembeli
const fillContact = (f, user) => ({
  ...f,
  email: f.email || user.email,
  name: f.name || user.name,
  phone: f.phone || user.phone || "",
});

const makeOrderNumber = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `EF-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${rand}`;
};

const validate = (f) => {
  const e = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
    e.email = "Enter a valid email address.";
  if (!/^(\+62|62|0)8\d{7,11}$/.test(f.phone.replace(/[\s-]/g, "")))
    e.phone = "Enter a valid mobile number, e.g. 0812 3456 7890.";
  if (f.name.trim().length < 3) e.name = "Enter your full name.";
  if (f.address.trim().length < 10)
    e.address = "Enter your full address (street, number, RT/RW).";
  if (!f.province) e.province = "Select your province.";
  else if (!f.city) e.city = "Select your city or regency.";
  else if (!f.districtId) e.districtId = "Select your district.";
  if (!/^\d{5}$/.test(f.postal.trim()))
    e.postal = "Postal code must be 5 digits.";
  return e;
};

const Field = ({
  label,
  name,
  value,
  onChange,
  error,
  type = "text",
  inputMode,
  autoComplete,
  placeholder,
  rows,
  className = "",
}) => {
  const Tag = rows ? "textarea" : "input";
  return (
    <div className={className}>
      <label htmlFor={name} className={labelCls}>
        {label}
      </label>
      <Tag
        id={name}
        name={name}
        type={rows ? undefined : type}
        rows={rows}
        inputMode={inputMode}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        aria-invalid={!!error}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`${fieldCls} mt-2 ${rows ? "resize-none" : ""} ${error ? "border-red-600" : ""}`}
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

const Choice = ({ selected, onClick, title, desc, right }) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    onClick={onClick}
    className={`flex w-full items-center justify-between gap-4 border px-4 py-4 text-left transition-colors ${
      selected
        ? "border-gray-500 bg-gray-500 text-white"
        : "border-zinc-300 bg-white hover:border-black/50"
    }`}
  >
    <span>
      <span className="block text-xs font-semibold md:text-sm">{title}</span>
      <span
        className={`mt-1 block text-[10px] md:text-xs ${selected ? "text-zinc-200" : "text-zinc-500"}`}
      >
        {desc}
      </span>
    </span>
    {right && (
      <span className="shrink-0 text-xs font-medium md:text-sm">{right}</span>
    )}
  </button>
);

const Checkout = () => {
  const { items, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const placed = useRef(false);
  // true kalau pembeli sudah mengisi atau memilih alamat sendiri, supaya
  // alamat default yang datang belakangan tidak menimpa isiannya
  const touched = useRef(false);

  const [form, setForm] = useState(() =>
    user ? fillContact(EMPTY_FORM, user) : EMPTY_FORM,
  );
  const [delivery, setDelivery] = useState("regular");
  const [payment, setPayment] = useState("jago");
  const [errors, setErrors] = useState({});

  const [saved, setSaved] = useState([]);
  const [savedId, setSavedId] = useState("");
  // Berubah setiap alamat diisi dari luar, untuk memuat ulang dropdown wilayah
  const [regionKey, setRegionKey] = useState(0);

  // Pembeli yang login: isi kontak dari akun, dan alamat default otomatis
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    api
      .getAddresses()
      .then((list) => {
        if (cancelled) return;
        setSaved(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def && !touched.current) {
          setSavedId(String(def.id));
          setForm((f) => ({ ...f, ...fromAddress(def) }));
          setRegionKey((k) => k + 1);
        }
      })
      .catch(() => {
        // Alamat tersimpan hanya kemudahan: kalau gagal, form diisi manual
      })
      .finally(() => {
        if (!cancelled) setForm((f) => fillContact(f, user));
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (items.length === 0 && !placed.current) {
    return <Navigate to="/cart" replace />;
  }

  const discountCode = DISCOUNT_CODES[state?.discountCode]
    ? state.discountCode
    : null;

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const discount = Math.round(subtotal * (DISCOUNT_CODES[discountCode] ?? 0));
  const freeShipping = subtotal >= FREE_SHIPPING_FROM;

  const deliveryOptions = [
    {
      id: "regular",
      title: "Regular",
      desc: "3-4 working days",
      price: freeShipping ? 0 : SHIPPING_FEE,
    },
    {
      id: "express",
      title: "Express",
      desc: "1-2 working days",
      price: EXPRESS_FEE,
    },
  ];
  const selectedDelivery = deliveryOptions.find((d) => d.id === delivery);
  const shipping = selectedDelivery.price;
  const total = subtotal - discount + shipping;

  const savedOptions = saved.map((a) => ({
    id: String(a.id),
    name: `${a.name}${a.isDefault ? " (default)" : ""} · ${a.street}`,
  }));
  const selectedSaved = saved.find((a) => String(a.id) === savedId);
  const needsRegion = Boolean(selectedSaved && !selectedSaved.districtId);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "name" || name === "address") touched.current = true;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const handleRegion = (patch) => {
    touched.current = true;
    setForm((f) => ({ ...f, ...patch }));
    setErrors((er) => ({
      ...er,
      province: undefined,
      city: undefined,
      districtId: undefined,
      postal: undefined,
    }));
  };

  // Pilih alamat tersimpan, atau "New address" (value kosong) untuk mengosongkan
  const pickSaved = (id) => {
    touched.current = true;
    setSavedId(id);
    const a = saved.find((x) => String(x.id) === id);
    setForm((f) => ({
      ...f,
      ...(a
        ? fromAddress(a)
        : { ...EMPTY_ADDRESS, name: "", phone: user?.phone ?? "" }),
    }));
    setErrors({});
    setRegionKey((k) => k + 1);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }

    const createdAt = new Date().toISOString();

    const order = {
      number: makeOrderNumber(),
      createdAt,
      status: "pending_payment",
      history: [{ status: "pending_payment", at: createdAt }],
      customer: {
        email: form.email.trim(),
        phone: form.phone.trim(),
        name: form.name.trim(),
      },
      address: {
        street: form.address.trim(),
        district: form.district,
        city: form.city,
        province: form.province,
        districtId: form.districtId,
        postal: form.postal.trim(),
      },
      note: form.note.trim(),
      delivery: {
        id: selectedDelivery.id,
        title: selectedDelivery.title,
        desc: selectedDelivery.desc,
      },
      payment: PAYMENTS.find((p) => p.id === payment).title,
      paymentId: payment,
      discountCode,
      items: items.map((i) => ({
        name: i.name,
        image: i.image,
        size: i.size,
        color: i.color,
        qty: i.qty,
        price: i.price,
      })),
      subtotal,
      discount,
      shipping,
      total,
    };

    try {
      localStorage.setItem("ef-last-order", JSON.stringify(order));
    } catch {}

    placed.current = true;
    clearCart();
    navigate("/order-success", { replace: true, state: { order } });
  };

  return (
    <main className="px-6 py-6 md:px-10">
      {/* Breadcrumb */}
      <nav className="text-xs uppercase tracking-widest text-zinc-500">
        <Link to="/cart" className="hover:text-black">
          <i className="ri-arrow-left-up-line ri-lg"></i> Cart
        </Link>
        <span className="mx-2">/</span>
        <span className="text-black">Checkout</span>
      </nav>
      {/* Breadcrumb */}

      {/* Header */}
      <h1 className="mt-4 font-anton text-3xl uppercase leading-none md:text-5xl lg:text-6xl">
        Almost full time.
      </h1>
      <p className="mt-2 text-xs md:text-sm text-zinc-600">
        Tell us where to send your kit.
      </p>
      {/* Header */}

      <hr className="mt-6 border-zinc-300" />

      <section className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Form */}
        <form id="checkout-form" onSubmit={handleSubmit} noValidate>
          {/* Step 1 */}
          <p className={`${labelCls} text-zinc-500`}>01 · Contact</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field
              label="Email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              value={form.email}
              onChange={handleChange}
              error={errors.email}
            />
            <Field
              label="WhatsApp number"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="081x xxxx xxxx"
              value={form.phone}
              onChange={handleChange}
              error={errors.phone}
            />
          </div>

          <p className={`${labelCls} mt-8 text-zinc-500`}>
            02 · Shipping address
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {saved.length > 0 && (
              <div className="sm:col-span-2">
                <SelectField
                  id="savedAddress"
                  label="Deliver to"
                  value={savedId}
                  onChange={(e) => pickSaved(e.target.value)}
                  placeholder="New address"
                  options={savedOptions}
                  labelCls={labelCls}
                  fieldCls={fieldCls}
                />
                {needsRegion && (
                  <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
                    This saved address has no district yet. Please select it
                    below.
                  </p>
                )}
              </div>
            )}
            <Field
              className="sm:col-span-2"
              label="Full name"
              name="name"
              autoComplete="name"
              placeholder="Receiver name"
              value={form.name}
              onChange={handleChange}
              error={errors.name}
            />
            <Field
              className="sm:col-span-2"
              label="Address"
              name="address"
              rows={3}
              autoComplete="street-address"
              placeholder="Street, number, RT/RW, landmark"
              value={form.address}
              onChange={handleChange}
              error={errors.address}
            />
            <RegionFields
              key={regionKey}
              value={{ districtId: form.districtId, postal: form.postal }}
              onChange={handleRegion}
              errors={errors}
              labelCls={labelCls}
              fieldCls={fieldCls}
            />
            <Field
              className="sm:col-span-2"
              label="Order note (optional)"
              name="note"
              rows={2}
              placeholder="Anything we should know?"
              value={form.note}
              onChange={handleChange}
            />
          </div>

          {/* Step 3 */}
          <p className={`${labelCls} mt-8 text-zinc-500`}>03 · Delivery</p>
          <div
            role="radiogroup"
            aria-label="Delivery method"
            className="mt-3 grid gap-2"
          >
            {deliveryOptions.map((d) => (
              <Choice
                key={d.id}
                selected={delivery === d.id}
                onClick={() => setDelivery(d.id)}
                title={d.title}
                desc={d.desc}
                right={d.price === 0 ? "FREE" : rupiah(d.price)}
              />
            ))}
          </div>

          {/* Step 4 */}
          <p className={`${labelCls} mt-8 text-zinc-500`}>04 · Payment</p>
          <div
            role="radiogroup"
            aria-label="Payment-method"
            className="mt-3 grid gap-2"
          >
            {PAYMENTS.map((p) => (
              <Choice
                key={p.id}
                selected={payment === p.id}
                onClick={() => setPayment(p.id)}
                title={p.title}
                desc={p.desc}
              />
            ))}
          </div>
        </form>
        {/* form */}

        {/* Ringkasan */}
        <aside className="self-start">
          <div className="bg-zinc-200 p-6 md:p-8">
            <h2 className="font-anton text-2xl uppercase leading-none md:text-3xl">
              Your order.
            </h2>

            <ul className="mt-6">
              {items.map((item) => (
                <li
                  key={item.lineId}
                  className="flex gap-6 border-b border-zinc-300 py-4"
                >
                  <div className="relative aspect-3/4 w-14 shrink-0 bg-zinc-300">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center bg-black px-1 text-[10px] text-white">
                      {item.qty}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium md:text-sm">
                        {item.name}
                      </p>
                      <p className="mt-1 text-[10px] md:text-xs text-zinc-500">
                        {[
                          item.size !== "-" ? `Size ${item.size}` : null,
                          item.color,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <p className="shrink-0 text-xs md:text-sm">
                      {rupiah(item.price * item.qty)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <dl className="mt-6 space-y-4 text-xs md:text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{rupiah(subtotal)}</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between">
                  <dt>Discount ({discountCode})</dt>
                  <dd>-{rupiah(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>{selectedDelivery.title} shipping</dt>
                <dd className={shipping === 0 ? "text-xs font-medium" : ""}>
                  {shipping === 0 ? "FREE" : rupiah(shipping)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex items-baseline justify-between border-t border-zinc-300 pt-6">
              <span className="text-xs font-medium uppercase">Total</span>
              <span className="font-anton text-2xl leading-none md:text-3xl">
                {rupiah(total)}
              </span>
            </div>
            <p className="mt-4 text-[10px] md:text-xs text-zinc-500">
              Taxes included. No surprises at the final whistle.
            </p>

            {Object.values(errors).some(Boolean) && (
              <p
                role="alert"
                className="mt-4 text-[10px] md:text-xs text-red-600"
              >
                Please check the highlighted fields.
              </p>
            )}

            <button
              type="submit"
              form="checkout-form"
              className="mt-8 flex w-full items-center justify-between bg-gray-500 px-5 py-5 text-[10px] md:text-xs font-medium uppercase text-white transition-colors hover:bg-zinc-800"
            >
              Place order
              <i aria-hidden className="ri-arrow-right-up-line ri-lg"></i>
            </button>
            <p className="mt-3 text-[10px] md:text-xs text-zinc-500">
              Secure checkout / Jago · Gopay · QRIS
            </p>
          </div>
        </aside>
        {/* Ringkasan */}
      </section>
    </main>
  );
};
export default Checkout;
