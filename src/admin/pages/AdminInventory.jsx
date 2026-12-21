import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import * as adminApi from "../../services/adminApi";
import { USE_MOCK } from "../../services/adminApi";
import { formatRupiah as rupiah } from "../../utils/format";
import AdminPageHeader from "../AdminPageHeader";
import AdminSelect from "../AdminSelect";
import Pagination from "../Pagination";
import StatCard from "../StatCard";

const PAGE_SIZE = 10;
const COLS = "md:grid-cols-[minmax(0,1fr)_240px_60px_110px_40px]";

const LEVELS = [
  { value: "", label: "Stock: All levels" },
  { value: "in", label: "Stock: In stock" },
  { value: "low", label: "Stock: Low" },
  { value: "out", label: "Stock: Out of stock" },
];

const BADGE = {
  in: ["In stock", "bg-green-100 text-green-800"],
  low: ["Low stock", "bg-amber-100 text-amber-800"],
  out: ["Out of stock", "bg-red-100 text-red-700"],
  inactive: ["Inactive", "bg-zinc-200 text-zinc-600"],
};

const sizeLabel = (s) => (s === "-" ? "OS" : s);
const num = (n) => Number(n ?? 0).toLocaleString("id-ID");

const compactRupiah = (n) =>
  n >= 1e9
    ? `Rp${(n / 1e9).toFixed(1)}B`
    : n >= 1e6
      ? `Rp${(n / 1e6).toFixed(1)}M`
      : rupiah(n);

const Chip = ({ size, qty, limit }) => {
  const tone =
    qty === 0
      ? "bg-red-100 text-red-700"
      : qty <= limit
        ? "bg-amber-100 text-amber-800"
        : "bg-zinc-200 text-zinc-700";
  return (
    <span className={`flex w-11 flex-col items-center py-1 ${tone}`}>
      <span className="text-[10px] font-semibold">{sizeLabel(size)}</span>
      <span className="text-[10px] opacity-80">{qty}</span>
    </span>
  );
};

const StockRow = ({ p, limit, editing, onEdit, onCancel, onSaved }) => {
  const sizes = Object.keys(p.stockBySize);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const startEdit = () => {
    setDraft(
      Object.fromEntries(sizes.map((s) => [s, String(p.stockBySize[s])])),
    );
    setError("");
    onEdit(p.id);
  };

  const valid = sizes.every((s) => /^\d{1,5}$/.test(draft[s] ?? ""));
  const draftTotal = sizes.reduce(
    (sum, s) => sum + (parseInt(draft[s], 10) || 0),
    0,
  );

  const save = async () => {
    if (!valid) {
      setError("Enter a whole number (0 or more) for every size.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await adminApi.updateStock(
        p.id,
        Object.fromEntries(sizes.map((s) => [s, parseInt(draft[s], 10)])),
      );
      onSaved();
    } catch (err) {
      setError(
        err.status === 0
          ? "Cannot reach the server. Please try again later."
          : err.message,
      );
    } finally {
      setSaving(false);
    }
  };

  const [badgeText, badgeCls] = BADGE[p.active ? p.level : "inactive"];

  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 border-b border-zinc-200 px-4 py-4 ${COLS} ${editing ? "bg-zinc-100" : ""}`}
    >
      <div className="order-1 flex min-w-0 items-center gap-3">
        <div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden bg-zinc-200">
          {p.image ? (
            <img
              src={p.image}
              alt={p.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <i
              aria-hidden
              className="ri-t-shirt-line text-lg text-zinc-400"
            ></i>
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium md:text-sm">{p.name}</p>
          <p className="mt-0.5 text-[10px] text-zinc-500">{p.category}</p>
        </div>
      </div>

      <div className="order-3 col-span-2 flex flex-wrap gap-1 md:order-2 md:col-span-1">
        {sizes.map((s) =>
          editing ? (
            <label
              key={s}
              className="flex w-11 flex-col items-center bg-white py-1"
            >
              <span className="text-[10px] font-semibold">{sizeLabel(s)}</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                aria-label={`${p.name}, size ${sizeLabel(s)}, stock`}
                value={draft[s] ?? ""}
                disabled={saving}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, [s]: e.target.value }));
                  setError("");
                }}
                className="mt-1 w-9 border border-zinc-300 px-0.5 py-1 text-center text-[10px] outline-none focus:border-black"
              />
            </label>
          ) : (
            <Chip key={s} size={s} qty={p.stockBySize[s]} limit={limit} />
          ),
        )}
      </div>

      <p className="order-4 text-xs font-medium md:order-3">
        <span className="font-normal text-zinc-500 md:hidden">Total </span>
        {editing ? draftTotal : p.stock}
      </p>

      <div className="order-2 justify-self-end md:order-4 md:justify-self-start">
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-medium ${badgeCls}`}
        >
          <span
            aria-hidden
            className="h-1.5 w-1.5 rounded-full bg-current"
          ></span>
          {badgeText}
        </span>
      </div>

      <div className="order-5 justify-self-end">
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            aria-label={`Edit stock for ${p.name}`}
            className="flex h-9 w-9 items-center justify-center transition-colors hover:bg-zinc-200"
          >
            <i
              aria-hidden
              className="ri-pencil-line text-base leading-none"
            ></i>
          </button>
        )}
      </div>

      {editing && (
        <div className="order-6 col-span-full flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="bg-gray-500 px-5 py-2.5 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save stock"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="border border-zinc-300 bg-white px-5 py-2.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 disabled:opacity-50"
          >
            Cancel
          </button>
          {error && (
            <p role="alert" className="text-[10px] text-red-600 md:text-xs">
              {error}
            </p>
          )}
        </div>
      )}
    </li>
  );
};

const AdminInventory = () => {
  const { reloadSummary } = useOutletContext();
  const [params, setParams] = useSearchParams();

  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const level = LEVELS.some((l) => l.value === params.get("level"))
    ? (params.get("level") ?? "")
    : "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);

  const [qInput, setQInput] = useState(q);
  const [data, setData] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [reloadKey, setReloadKey] = useState(0);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    setQInput(q);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listStock({ q, category, level, page, pageSize: PAGE_SIZE })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setState({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [q, category, level, page, reloadKey]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v == null) next.delete(k);
      else next.set(k, String(v));
    });
    setParams(next);
    setEditingId(null);
  };

  const reload = () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    setReloadKey((n) => n + 1);
  };

  const onSaved = () => {
    setEditingId(null);
    setReloadKey((n) => n + 1);
    reloadSummary();
  };

  const summary = data?.summary;
  const limit = summary?.lowStockLimit ?? 5;
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const shownPage = data?.page ?? page;
  const from = total === 0 ? 0 : (shownPage - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, shownPage * PAGE_SIZE);
  const maxUnits = Math.max(1, ...(data?.categories ?? []).map((c) => c.units));

  const categoryOptions = [
    { value: "", label: "Category: All" },
    ...(data?.categories ?? []).map((c) => ({
      value: c.name,
      label: `Category: ${c.name}`,
    })),
  ];

  return (
    <>
      <AdminPageHeader
        section="Inventory"
        title="Stock on the bench."
        subtitle="Monitor stock levels by size and spot low-stock products."
      >
        {USE_MOCK && (
          <span className="bg-zinc-200 px-3 py-1.5 text-[10px] uppercase text-zinc-600">
            Sample data
          </span>
        )}
      </AdminPageHeader>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        <StatCard
          dark
          label="Total units"
          icon="ri-box-3-line"
          loading={!summary}
          value={num(summary?.totalUnits)}
          note="Across active products"
        />
        <StatCard
          label="Low stock"
          icon="ri-alert-line"
          loading={!summary}
          value={summary?.lowStockCount}
          note={`Sizes with ${limit} or fewer left`}
        />
        <StatCard
          label="Out of stock"
          icon="ri-t-shirt-line"
          loading={!summary}
          value={summary?.outOfStockCount}
          note="Products with nothing left"
        />
        <StatCard
          label="Stock value"
          icon="ri-wallet-3-line"
          loading={!summary}
          value={compactRupiah(summary?.stockValue ?? 0)}
          note={`${rupiah(summary?.stockValue ?? 0)} at selling price`}
        />
      </div>

      <div className="mt-8 grid gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Daftar stok */}
        <div className="min-w-0">
          <div className="flex flex-col gap-3 md:flex-row">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                update({ q: qInput.trim(), page: null });
              }}
              role="search"
              className="relative flex-1"
            >
              <i
                aria-hidden
                className="ri-search-line absolute left-4 top-1/2 -translate-y-1/2 text-base leading-none text-zinc-400"
              ></i>
              <input
                type="search"
                value={qInput}
                onChange={(e) => {
                  setQInput(e.target.value);
                  if (e.target.value === "" && q) update({ q: "", page: null });
                }}
                aria-label="Search products"
                placeholder="Search by product name..."
                className="h-10.5 w-full border border-zinc-300 bg-white pl-11 pr-4 text-xs text-black outline-none placeholder:text-zinc-400 focus:border-black md:text-sm"
              />
            </form>
            <div className="grid grid-cols-2 gap-3 md:w-96">
              <AdminSelect
                label="Filter by category"
                value={category}
                onChange={(v) => update({ category: v, page: null })}
                options={categoryOptions}
              />
              <AdminSelect
                label="Filter by stock level"
                value={level}
                onChange={(v) => update({ level: v, page: null })}
                options={LEVELS}
              />
            </div>
          </div>

          <div
            className={`mt-4 border border-zinc-200 bg-stone-50 ${state.loading && data ? "opacity-60" : ""}`}
          >
            <div
              className={`hidden bg-zinc-200 px-4 py-3 text-[10px] font-medium uppercase text-zinc-500 md:grid md:gap-3 ${COLS}`}
            >
              <span>Product</span>
              <span>Sizes · Units</span>
              <span>Total</span>
              <span>Status</span>
              <span></span>
            </div>

            {state.error ? (
              <div className="p-6">
                <p role="alert" className="text-xs text-red-600 md:text-sm">
                  {state.error}
                </p>
                <button
                  type="button"
                  onClick={reload}
                  className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
                >
                  Try again
                </button>
              </div>
            ) : !data ? (
              <p className="p-6 text-xs text-zinc-500 md:text-sm">
                Loading stock...
              </p>
            ) : data.items.length === 0 ? (
              <p className="p-6 text-xs text-zinc-500 md:text-sm">
                No products match your filters.
              </p>
            ) : (
              <ul>
                {data.items.map((p) => (
                  <StockRow
                    key={p.id}
                    p={p}
                    limit={limit}
                    editing={editingId === p.id}
                    onEdit={setEditingId}
                    onCancel={() => setEditingId(null)}
                    onSaved={onSaved}
                  />
                ))}
              </ul>
            )}

            {data && total > 0 && (
              <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[10px] text-zinc-500 md:text-xs">
                  Showing {from}-{to} of {total}{" "}
                  {total === 1 ? "product" : "products"}
                </p>
                <Pagination
                  page={shownPage}
                  pages={pages}
                  onChange={(n) => update({ page: n === 1 ? "" : n })}
                />
              </div>
            )}
          </div>
        </div>

        {/* Kolom samping */}
        <div className="grid min-w-0 gap-6 self-start md:grid-cols-2 2xl:grid-cols-1">
          <section className="border border-zinc-200 bg-stone-50 p-5">
            <h2 className="font-anton text-xl uppercase leading-none">
              Needs attention
            </h2>
            <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
              Lowest stock first
            </p>
            {!data ? (
              <p className="mt-4 text-xs text-zinc-500">Loading...</p>
            ) : data.attention.length === 0 ? (
              <p className="mt-4 text-xs text-zinc-500">
                Nothing is running low.
              </p>
            ) : (
              <ul className="mt-3">
                {data.attention.map((a) => (
                  <li key={`${a.productId}-${a.size}`}>
                    <button
                      type="button"
                      onClick={() => update({ q: a.name, page: null })}
                      className="flex w-full items-center justify-between gap-3 border-b border-zinc-200 py-3 text-left transition-opacity hover:opacity-60"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium">
                          {a.name}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-zinc-500">
                          {a.size === "-" ? "One size" : `Size ${a.size}`}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 text-xs font-medium ${a.qty === 0 ? "text-red-600" : "text-amber-700"}`}
                      >
                        {a.qty === 0 ? "Out" : `${a.qty} left`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="border border-zinc-200 bg-stone-50 p-5">
            <h2 className="font-anton text-xl uppercase leading-none">
              By category
            </h2>
            <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
              Units on hand
            </p>
            {!data ? (
              <p className="mt-4 text-xs text-zinc-500">Loading...</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {data.categories.map((c) => (
                  <li key={c.name}>
                    <div className="flex justify-between text-xs">
                      <span>{c.name}</span>
                      <span className="font-medium">{num(c.units)}</span>
                    </div>
                    <div className="mt-2 h-1.5 bg-zinc-200">
                      <div
                        className="h-full bg-gray-500"
                        style={{
                          width: `${Math.round((c.units / maxUnits) * 100)}%`,
                        }}
                      ></div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
};

export default AdminInventory;
