import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as adminApi from "../services/adminApi";

const labelCls =
  "text-[10px] font-medium uppercase tracking-wide text-zinc-500";
const fieldCls =
  "mt-2 w-full border border-zinc-300 bg-white px-3 py-2.5 text-xs text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-black disabled:opacity-60 md:text-sm";
const selectCls =
  "w-full appearance-none border border-zinc-300 bg-white py-2.5 pl-3 pr-9 text-xs text-black outline-none transition-colors focus:border-black disabled:opacity-60 md:text-sm";

const DEFAULT_SIZES = ["S", "M", "L", "XL", "XXL"];
const toInt = (v) => parseInt(v, 10) || 0;

const EMPTY = {
  name: "",
  category: "",
  price: "",
  variant: "",
  badge: "",
  description: "",
  material: "",
  colors: "",
  image: "",
  active: true,
};

const Field = ({ id, label, error, hint, className = "", children }) => (
  <div className={className}>
    <label htmlFor={id} className={labelCls}>
      {label}
    </label>
    {children}
    {hint && !error && <p className="mt-1 text-[10px] text-zinc-500">{hint}</p>}
    {error && (
      <p role="alert" className="mt-1 text-[10px] text-red-600 md:text-xs">
        {error}
      </p>
    )}
  </div>
);

// id = "new" untuk tambah produk, selain itu id produk yang diedit
const ProductForm = ({ id, options, onBack, onSaved }) => {
  const isNew = id === "new";
  const [form, setForm] = useState(EMPTY);
  const [product, setProduct] = useState(null);
  const [load, setLoad] = useState({ loading: !isNew, error: "" });
  const [retry, setRetry] = useState(0);

  // Hanya untuk produk baru
  const [sizes, setSizes] = useState([]);
  const [oneSize, setOneSize] = useState(false);
  const [stockDraft, setStockDraft] = useState({});

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);

  const allSizes = [...new Set([...DEFAULT_SIZES, ...(options?.sizes ?? [])])];

  const categoryOptions = [
    ...new Set([form.category, ...(options?.categories ?? [])]),
  ].filter(Boolean);

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    adminApi
      .getProduct(id)
      .then((p) => {
        if (cancelled) return;
        setProduct(p);
        setForm({
          name: p.name,
          category: p.category,
          price: String(p.price),
          variant: p.variant ?? "",
          badge: p.badge ?? "",
          description: p.description ?? "",
          material: p.material ?? "",
          colors: (p.colors ?? []).join(", "),
          image: p.image ?? "",
          active: p.active,
        });
        setLoad({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setLoad({ loading: false, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [id, isNew, retry]);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setSaved(false);
    setFormError("");
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const toggleSize = (s) => {
    setOneSize(false);
    setSaved(false);
    setErrors((er) => ({ ...er, sizes: undefined, stock: undefined }));
    setSizes((cur) =>
      cur.includes(s)
        ? cur.filter((x) => x !== s)
        : [...cur, s].sort((a, b) => allSizes.indexOf(a) - allSizes.indexOf(b)),
    );
  };

  const toggleOneSize = () => {
    setOneSize((o) => !o);
    setSizes([]);
    setErrors((er) => ({ ...er, sizes: undefined, stock: undefined }));
  };

  const validate = () => {
    const er = {};
    const rawPrice = form.price.replace(/[.\s]/g, "");
    if (form.name.trim().length < 3) er.name = "Enter the product name.";
    if (!form.category.trim()) er.category = "Select a category.";
    if (!/^\d+$/.test(rawPrice) || Number(rawPrice) < 1) {
      er.price = "Enter the price in whole rupiah, e.g. 429000.";
    }
    if (isNew) {
      if (!oneSize && sizes.length === 0) {
        er.sizes = "Pick at least one size, or One size.";
      } else {
        const keys = oneSize ? ["-"] : sizes;
        if (!keys.every((k) => /^\d{1,5}$/.test(stockDraft[k] ?? "0"))) {
          er.stock = "Stock must be whole numbers, 0 or more.";
        }
      }
    }
    return { er, price: Number(rawPrice) };
  };

  const submit = async (e) => {
    e.preventDefault();
    const { er, price } = validate();
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(`pf-${first}`)?.focus();
      return;
    }

    setSaving(true);
    setFormError("");
    setSaved(false);

    const base = {
      name: form.name.trim(),
      category: form.category.trim(),
      price,
      variant: form.variant.trim(),
      badge: form.badge.trim(),
      description: form.description.trim(),
      material: form.material.trim(),
      image: form.image.trim(),
      colors: form.colors
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      active: form.active,
    };

    try {
      if (isNew) {
        const keys = oneSize ? ["-"] : sizes;
        const created = await adminApi.createProduct({
          ...base,
          sizes: oneSize ? [] : sizes,
          stockBySize: Object.fromEntries(
            keys.map((k) => [k, toInt(stockDraft[k])]),
          ),
        });
        onSaved(created, true);
      } else {
        const updated = await adminApi.updateProduct(id, base);
        setProduct(updated);
        setSaved(true);
        onSaved(updated, false);
      }
    } catch (err) {
      setFormError(
        err.status === 0
          ? "Cannot reach the server. Please try again later."
          : err.message,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-zinc-200 bg-stone-50 p-5 md:p-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs xl:hidden"
      >
        <i
          aria-hidden
          className="ri-arrow-left-up-line text-sm leading-none"
        ></i>
        Back to products
      </button>

      <h2 className="font-anton text-2xl uppercase leading-none">
        {isNew ? "Add new item" : "Edit product"}
      </h2>

      {load.loading ? (
        <p className="mt-5 text-xs text-zinc-500 md:text-sm">
          Loading product...
        </p>
      ) : load.error ? (
        <div className="mt-5">
          <p role="alert" className="text-xs text-red-600 md:text-sm">
            {load.error}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoad({ loading: true, error: "" });
              setRetry((n) => n + 1);
            }}
            className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
          >
            Try again
          </button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 grid gap-4">
          <Field id="pf-name" label="Product name" error={errors.name}>
            <input
              id="pf-name"
              name="name"
              value={form.name}
              onChange={change}
              disabled={saving}
              placeholder="e.g. Matchday crew sweat"
              className={fieldCls}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field id="pf-category" label="Category" error={errors.category}>
              <div className="relative mt-2">
                <select
                  id="pf-category"
                  name="category"
                  value={form.category}
                  onChange={change}
                  disabled={saving}
                  className={selectCls}
                >
                  <option value="">Select category</option>
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <i
                  aria-hidden
                  className="ri-arrow-down-s-line pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-base leading-none text-zinc-500"
                ></i>
              </div>
            </Field>
            <Field id="pf-price" label="Price (Rp)" error={errors.price}>
              <input
                id="pf-price"
                name="price"
                inputMode="numeric"
                value={form.price}
                onChange={change}
                disabled={saving}
                placeholder="429000"
                className={fieldCls}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field id="pf-variant" label="Variant" hint="Optional">
              <input
                id="pf-variant"
                name="variant"
                value={form.variant}
                onChange={change}
                disabled={saving}
                placeholder="e.g. Home kit"
                className={fieldCls}
              />
            </Field>
            <Field id="pf-badge" label="Badge" hint="Optional">
              <input
                id="pf-badge"
                name="badge"
                value={form.badge}
                onChange={change}
                disabled={saving}
                placeholder="e.g. New"
                className={fieldCls}
              />
            </Field>
          </div>

          <Field id="pf-description" label="Description">
            <textarea
              id="pf-description"
              name="description"
              rows={4}
              value={form.description}
              onChange={change}
              disabled={saving}
              className={`${fieldCls} resize-none`}
            />
          </Field>

          <Field id="pf-material" label="Material">
            <input
              id="pf-material"
              name="material"
              value={form.material}
              onChange={change}
              disabled={saving}
              placeholder="e.g. 100% combed cotton"
              className={fieldCls}
            />
          </Field>

          <Field
            id="pf-colors"
            label="Colours"
            hint="Colour codes separated by commas, e.g. #111111, #ece8dc"
          >
            <input
              id="pf-colors"
              name="colors"
              value={form.colors}
              onChange={change}
              disabled={saving}
              placeholder="#111111, #ece8dc"
              className={fieldCls}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {form.colors
                .split(",")
                .map((c) => c.trim())
                .filter(Boolean)
                .map((c, i) =>
                  /^#[0-9a-f]{3,8}$/i.test(c) ? (
                    <span
                      key={`${c}-${i}`}
                      title={c}
                      className="h-6 w-6 border border-zinc-300"
                      style={{ backgroundColor: c }}
                    ></span>
                  ) : (
                    <span
                      key={`${c}-${i}`}
                      className="text-[10px] text-zinc-500"
                    >
                      {c}
                    </span>
                  ),
                )}
            </div>
          </Field>

          <Field
            id="pf-image"
            label="Image"
            hint="Path or link of the product image. Upload comes later."
          >
            <div className="mt-2 flex gap-3">
              <div className="flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden bg-zinc-200">
                {form.image.trim() ? (
                  <img
                    src={form.image.trim()}
                    alt=""
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <i
                    aria-hidden
                    className="ri-image-line text-lg text-zinc-400"
                  ></i>
                )}
              </div>
              <input
                id="pf-image"
                name="image"
                value={form.image}
                onChange={change}
                disabled={saving}
                placeholder="/assets/products/jersey.png"
                className={`${fieldCls} mt-0 min-w-0 flex-1`}
              />
            </div>
          </Field>

          {/* Ukuran dan stok */}
          {isNew ? (
            <>
              <div>
                <p className={labelCls}>Available sizes</p>
                <div
                  id="pf-sizes"
                  tabIndex={-1}
                  className="mt-2 flex flex-wrap gap-2 outline-none"
                >
                  {allSizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={sizes.includes(s)}
                      onClick={() => toggleSize(s)}
                      disabled={saving}
                      className={`min-w-11 border px-3 py-2 text-[10px] font-medium transition-colors md:text-xs ${
                        sizes.includes(s)
                          ? "border-black bg-black text-white"
                          : "border-zinc-300 bg-white hover:bg-zinc-200"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={oneSize}
                    onClick={toggleOneSize}
                    disabled={saving}
                    className={`border px-3 py-2 text-[10px] font-medium transition-colors md:text-xs ${
                      oneSize
                        ? "border-black bg-black text-white"
                        : "border-zinc-300 bg-white hover:bg-zinc-200"
                    }`}
                  >
                    One size
                  </button>
                </div>
                {errors.sizes ? (
                  <p
                    role="alert"
                    className="mt-1 text-[10px] text-red-600 md:text-xs"
                  >
                    {errors.sizes}
                  </p>
                ) : (
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Sizes cannot be changed after the product is created.
                  </p>
                )}
              </div>

              {(oneSize || sizes.length > 0) && (
                <div>
                  <p className={labelCls}>Starting stock</p>
                  <div
                    id="pf-stock"
                    tabIndex={-1}
                    className="mt-2 flex flex-wrap gap-2 outline-none"
                  >
                    {(oneSize ? ["-"] : sizes).map((k) => (
                      <label
                        key={k}
                        className="flex w-14 flex-col items-center bg-white py-1.5"
                      >
                        <span className="text-[10px] font-semibold">
                          {k === "-" ? "Stock" : k}
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          aria-label={`Starting stock${k === "-" ? "" : `, size ${k}`}`}
                          value={stockDraft[k] ?? "0"}
                          disabled={saving}
                          onChange={(e) => {
                            setStockDraft((d) => ({
                              ...d,
                              [k]: e.target.value,
                            }));
                            setErrors((er) => ({ ...er, stock: undefined }));
                          }}
                          className="mt-1 w-11 border border-zinc-300 px-0.5 py-1 text-center text-[10px] outline-none focus:border-black"
                        />
                      </label>
                    ))}
                  </div>
                  {errors.stock && (
                    <p
                      role="alert"
                      className="mt-1 text-[10px] text-red-600 md:text-xs"
                    >
                      {errors.stock}
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            <div>
              <p className={labelCls}>Sizes and stock</p>
              <p className="mt-2 text-xs text-zinc-600">
                {product?.sizes?.length ? product.sizes.join(", ") : "One size"}
                {" · "}
                {product?.stock ?? 0} units
              </p>
              <p className="mt-1 text-[10px] text-zinc-500">
                Sizes are fixed once a product is created. Stock is managed in{" "}
                <Link
                  to={`/admin/inventory?q=${encodeURIComponent(product?.name ?? "")}`}
                  className="underline underline-offset-2 hover:opacity-60"
                >
                  Inventory
                </Link>
                .
              </p>
            </div>
          )}

          {/* Aktif atau tidak */}
          <div className="flex items-center justify-between gap-4 border-t border-zinc-200 pt-4">
            <div>
              <p className="text-xs font-medium">Visible in the shop</p>
              <p className="mt-0.5 text-[10px] text-zinc-500">
                Turn off to hide the product from customers.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.active}
              aria-label="Visible in the shop"
              disabled={saving}
              onClick={() => {
                setForm((f) => ({ ...f, active: !f.active }));
                setSaved(false);
              }}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${form.active ? "bg-gray-500" : "bg-zinc-300"}`}
            >
              <span
                aria-hidden
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${form.active ? "translate-x-5" : "translate-x-0"}`}
              ></span>
            </button>
          </div>

          {formError && (
            <p role="alert" className="text-[10px] text-red-600 md:text-xs">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="bg-gray-500 px-6 py-3.5 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
            >
              {saving ? "Saving..." : isNew ? "Save product" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={onBack}
              disabled={saving}
              className="border border-zinc-300 bg-white px-6 py-3.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 disabled:opacity-50 md:text-xs"
            >
              {isNew ? "Cancel" : "Close"}
            </button>
            {saved && (
              <p
                role="status"
                className="text-[10px] text-green-600 md:text-xs"
              >
                Changes saved.
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  );
};

export default ProductForm;
