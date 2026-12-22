import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import * as adminApi from "../../services/adminApi";
import { USE_MOCK } from "../../services/adminApi";
import { formatRupiah as rupiah } from "../../utils/format";
import AdminPageHeader from "../AdminPageHeader";
import AdminSelect from "../AdminSelect";
import Pagination from "../Pagination";
import ProductForm from "../ProductForm";
import StockBadge from "../StockBadge";

const PAGE_SIZE = 10;
const COLS = "md:grid-cols-[minmax(0,1fr)_95px_75px_115px]";

const STATUS_OPTIONS = [
  { value: "", label: "Status: All" },
  { value: "active", label: "Status: Active" },
  { value: "inactive", label: "Status: Inactive" },
];

const SORT_OPTIONS = [
  { value: "", label: "Sort: Newest" },
  { value: "name", label: "Sort: Name A-Z" },
  { value: "price_asc", label: "Sort: Price low to high" },
  { value: "price_desc", label: "Sort: Price high to low" },
];

const AdminProducts = () => {
  const { reloadSummary } = useOutletContext();
  const [params, setParams] = useSearchParams();

  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const status = STATUS_OPTIONS.some((o) => o.value === params.get("status"))
    ? (params.get("status") ?? "")
    : "";
  const sort = SORT_OPTIONS.some((o) => o.value === params.get("sort"))
    ? (params.get("sort") ?? "")
    : "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const selected = params.get("product") ?? "";

  const [qInput, setQInput] = useState(q);
  const [data, setData] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setQInput(q);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listProducts({ q, category, status, sort, page, pageSize: PAGE_SIZE })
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
  }, [q, category, status, sort, page, reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v == null) next.delete(k);
      else next.set(k, String(v));
    });
    setParams(next);
  };

  const reload = () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    setReloadKey((n) => n + 1);
  };

  // Dipanggil form setelah produk tersimpan
  const onSaved = (product, created) => {
    setReloadKey((n) => n + 1);
    reloadSummary();
    if (created) {
      setNotice(`${product.name} was added.`);
      update({ product: "" });
    }
  };

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const shownPage = data?.page ?? page;
  const from = total === 0 ? 0 : (shownPage - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, shownPage * PAGE_SIZE);

  const tabs = [
    { name: "", label: "All", count: data?.counts.all },
    ...(data?.counts.categories ?? []).map((c) => ({
      name: c.name,
      label: c.name,
      count: c.count,
    })),
  ];

  return (
    <>
      <AdminPageHeader
        section="Products"
        title="The everyday rotation."
        subtitle="Manage prices, sizes and availability."
      >
        {USE_MOCK && (
          <span className="bg-zinc-200 px-3 py-1.5 text-[10px] uppercase text-zinc-600">
            Sample data
          </span>
        )}
        <button
          type="button"
          onClick={() => update({ product: "new" })}
          className="inline-flex items-center gap-2 bg-gray-500 px-5 py-3 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 md:text-xs"
        >
          <i aria-hidden className="ri-add-line text-base leading-none"></i>
          Add product
        </button>
      </AdminPageHeader>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Daftar */}
        <div className={`min-w-0 ${selected ? "hidden xl:block" : ""}`}>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {tabs.map((t) => (
              <button
                key={t.name || "all"}
                type="button"
                aria-pressed={category === t.name}
                onClick={() => update({ category: t.name, page: null })}
                className={`shrink-0 whitespace-nowrap px-4 py-2 text-[10px] font-medium transition-colors md:text-xs ${
                  category === t.name
                    ? "bg-black text-white"
                    : "border border-zinc-300 bg-white hover:bg-zinc-200"
                }`}
              >
                {t.label}
                {t.count != null && ` ${t.count}`}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-3 md:flex-row">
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
                label="Filter by status"
                value={status}
                onChange={(v) => update({ status: v, page: null })}
                options={STATUS_OPTIONS}
              />
              <AdminSelect
                label="Sort products"
                value={sort}
                onChange={(v) => update({ sort: v, page: null })}
                options={SORT_OPTIONS}
              />
            </div>
          </div>

          {notice && (
            <p role="status" className="mt-4 text-[10px] text-green-600 md:text-xs">
              {notice}
            </p>
          )}

          <div
            className={`mt-4 border border-zinc-200 bg-stone-50 ${state.loading && data ? "opacity-60" : ""}`}
          >
            <div
              className={`hidden bg-zinc-200 px-4 py-3 text-[10px] font-medium uppercase text-zinc-500 md:grid md:gap-3 ${COLS}`}
            >
              <span>Product</span>
              <span>Price</span>
              <span>Stock</span>
              <span>Status</span>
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
              <p className="p-6 text-xs text-zinc-500 md:text-sm">Loading products...</p>
            ) : data.items.length === 0 ? (
              <p className="p-6 text-xs text-zinc-500 md:text-sm">
                No products match your filters.
              </p>
            ) : (
              <ul>
                {data.items.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => update({ product: p.id })}
                      aria-current={selected === String(p.id) ? "true" : undefined}
                      className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-zinc-200 px-4 py-4 text-left transition-colors hover:bg-zinc-100 ${COLS} ${selected === String(p.id) ? "bg-zinc-100" : ""}`}
                    >
                      <span className="order-1 flex min-w-0 items-center gap-3">
                        <span className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden bg-zinc-200">
                          {p.image ? (
                            <img
                              src={p.image}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <i aria-hidden className="ri-t-shirt-line text-lg text-zinc-400"></i>
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium md:text-sm">
                            {p.name}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-zinc-500">
                            {p.category}
                          </span>
                        </span>
                      </span>
                      <span className="order-3 text-xs md:order-2">{rupiah(p.price)}</span>
                      <span className="order-4 text-right text-xs md:order-3 md:text-left">
                        {p.stock} units
                      </span>
                      <span className="order-2 justify-self-end md:order-4 md:justify-self-start">
                        <StockBadge level={p.level} active={p.active} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {data && total > 0 && (
              <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[10px] text-zinc-500 md:text-xs">
                  Showing {from}-{to} of {total} {total === 1 ? "product" : "products"}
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

        {/* Panel form */}
        <div className={`min-w-0 self-start ${selected ? "" : "hidden xl:block"}`}>
          {selected ? (
            <ProductForm
              key={selected}
              id={selected}
              options={data?.options}
              onBack={() => update({ product: "" })}
              onSaved={onSaved}
            />
          ) : (
            <div className="border border-zinc-200 bg-stone-50 p-8 text-center">
              <i aria-hidden className="ri-t-shirt-line text-5xl leading-none text-zinc-300"></i>
              <p className="mt-4 text-xs text-zinc-600 md:text-sm">
                Select a product to edit it, or add a new one.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default AdminProducts;