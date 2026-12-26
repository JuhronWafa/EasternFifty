import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import * as adminApi from "../../services/adminApi";
import { USE_MOCK } from "../../services/adminApi";
import { formatRupiah as rupiah } from "../../utils/format";
import AdminPageHeader from "../AdminPageHeader";
import RevenueChart from "../RevenueChart";
import StatCard from "../StatCard";
import StatusBadge from "../StatusBadge";
import { fmtShort } from "../orderStatus";

const RANGES = [
  { id: "7d", label: "7D", text: "Last 7 days" },
  { id: "30d", label: "30D", text: "Last 30 days" },
  { id: "12m", label: "12M", text: "Last 12 months" },
];

const COLS = "md:grid-cols-[130px_minmax(0,1fr)_95px_120px]";

const num = (n) => Number(n ?? 0).toLocaleString("id-ID");

const compactRupiah = (n) =>
  n >= 1e9
    ? `Rp${(n / 1e9).toFixed(1)}B`
    : n >= 1e6
      ? `Rp${(n / 1e6).toFixed(1)}M`
      : rupiah(n);

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const Change = ({ value, dark = false, suffix }) =>
  value == null ? (
    <span>{suffix}</span>
  ) : (
    <>
      <span
        className={`font-medium ${
          value >= 0 ? (dark ? "text-green-400" : "text-green-700") : "text-red-500"
        }`}
      >
        {value >= 0 ? "+" : ""}
        {value.toFixed(1)}%
      </span>{" "}
      {suffix}
    </>
  );

const pill =
  "inline-flex items-center gap-2 border border-zinc-300 bg-white px-4 py-2 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 md:text-xs";

const AdminDashboard = () => {
  const { summary } = useOutletContext();

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const [range, setRange] = useState("12m");
  const [series, setSeries] = useState(null);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [seriesError, setSeriesError] = useState("");

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getOverview()
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getRevenueSeries(range)
      .then((s) => {
        if (cancelled) return;
        setSeries(s);
        setSeriesError("");
        setSeriesLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setSeriesError(err.message);
        setSeriesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range, retry]);

  const t = data?.totals;
  const maxCat = Math.max(1, ...(data?.categories ?? []).map((c) => c.revenue));
  const rangeText = RANGES.find((r) => r.id === range)?.text;

  return (
    <>
      <AdminPageHeader
        section="Overview"
        title="Full time. Full view."
        subtitle="Revenue, orders and matchday activity across the Eastern Fifty store."
      >
        {USE_MOCK && (
          <span className="bg-zinc-200 px-3 py-1.5 text-[10px] uppercase text-zinc-600">
            Sample data
          </span>
        )}
        <Link
          to="/admin/products?product=new"
          className="inline-flex items-center gap-2 bg-gray-500 px-5 py-3 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 md:text-xs"
        >
          <i aria-hidden className="ri-add-line text-base leading-none"></i>
          Add product
        </Link>
      </AdminPageHeader>

      {/* Perlu perhatian */}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/admin/orders?status=pending_payment" className={pill}>
          <span className="font-anton text-sm">{summary?.awaitingPayment ?? "-"}</span>
          awaiting payment
        </Link>
        <Link to="/admin/orders?status=paid" className={pill}>
          <span className="font-anton text-sm">{summary?.toPack ?? "-"}</span>
          to pack
        </Link>
        <Link to="/admin/inventory" className={pill}>
          <span className="font-anton text-sm">{summary?.lowStockCount ?? "-"}</span>
          low-stock sizes
        </Link>
      </div>

      {error ? (
        <div className="mt-8">
          <p role="alert" className="text-xs text-red-600 md:text-sm">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setRetry((n) => n + 1)}
            className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* Kartu */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            <StatCard
              dark
              label="Revenue · this month"
              icon="ri-wallet-3-line"
              loading={!data}
              value={compactRupiah(t?.revenue ?? 0)}
              note={<Change dark value={t?.revenueChange} suffix="vs last month" />}
            />
            <StatCard
              to="/admin/orders"
              label="Orders · this month"
              icon="ri-shopping-bag-3-line"
              loading={!data}
              value={num(t?.orders)}
              note={<Change value={t?.ordersChange} suffix="vs last month" />}
            />
            <StatCard
              to="/admin/products"
              label="Active products"
              icon="ri-t-shirt-line"
              loading={!data}
              value={num(t?.products)}
              note={`${t?.newProducts ?? 0} added this month`}
            />
            <StatCard
              label="Customers"
              icon="ri-group-line"
              loading={!data}
              value={num(t?.customers)}
              note={`${t?.newCustomers ?? 0} new this month`}
            />
          </div>

          {/* Grafik dan kategori */}
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section className="min-w-0 border border-zinc-200 bg-stone-50 p-5 md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-anton text-xl uppercase leading-none">Revenue</h2>
                  <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
                    {rangeText} · IDR
                  </p>
                </div>
                <div className="flex gap-1">
                  {RANGES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={range === r.id}
                      onClick={() => {
                        setSeriesLoading(true);
                        setRange(r.id);
                      }}
                      className={`px-3 py-2 text-[10px] font-medium transition-colors md:text-xs ${
                        range === r.id
                          ? "bg-black text-white"
                          : "border border-zinc-300 bg-white hover:bg-zinc-200"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`mt-6 ${seriesLoading && series ? "opacity-50" : ""}`}>
                {seriesError ? (
                  <p role="alert" className="text-xs text-red-600 md:text-sm">
                    {seriesError}
                  </p>
                ) : !series ? (
                  <p className="flex h-60 items-center justify-center text-xs text-zinc-500">
                    Loading chart...
                  </p>
                ) : (
                  <RevenueChart points={series.points} />
                )}
              </div>
            </section>

            <section className="border border-zinc-200 bg-stone-50 p-5 md:p-6">
              <h2 className="font-anton text-xl uppercase leading-none">Top categories</h2>
              <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">Share of sales</p>
              {!data ? (
                <p className="mt-4 text-xs text-zinc-500">Loading...</p>
              ) : data.categories.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500">No sales yet.</p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {data.categories.map((c, i) => (
                    <li key={c.name}>
                      <div className="flex justify-between text-xs">
                        <span>{c.name}</span>
                        <span className="font-medium">{compactRupiah(c.revenue)}</span>
                      </div>
                      <div className="mt-2 h-1.5 bg-zinc-200">
                        <div
                          className={`h-full ${i === 0 ? "bg-neutral-900" : "bg-gray-500"}`}
                          style={{ width: `${Math.round((c.revenue / maxCat) * 100)}%` }}
                        ></div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Penjualan terbaru dan stok menipis */}
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section className="min-w-0 border border-zinc-200 bg-stone-50 p-5 md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-anton text-xl uppercase leading-none">Recent sales</h2>
                  <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
                    Latest orders from the storefront
                  </p>
                </div>
                <Link
                  to="/admin/orders"
                  className="border border-zinc-300 bg-white px-4 py-2.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 md:text-xs"
                >
                  View all
                </Link>
              </div>

              <div className="mt-5 border border-zinc-200">
                <div
                  className={`hidden bg-zinc-200 px-4 py-3 text-[10px] font-medium uppercase text-zinc-500 md:grid md:gap-3 ${COLS}`}
                >
                  <span>Order</span>
                  <span>Customer</span>
                  <span>Total</span>
                  <span>Status</span>
                </div>
                {!data ? (
                  <p className="p-5 text-xs text-zinc-500">Loading...</p>
                ) : data.recentSales.length === 0 ? (
                  <p className="p-5 text-xs text-zinc-500">No orders yet.</p>
                ) : (
                  <ul>
                    {data.recentSales.map((o) => (
                      <li key={o.number}>
                        <Link
                          to={`/admin/orders?order=${encodeURIComponent(o.number)}`}
                          className={`grid grid-cols-2 items-center gap-x-3 gap-y-2 border-b border-zinc-200 px-4 py-4 transition-colors last:border-b-0 hover:bg-zinc-100 ${COLS}`}
                        >
                          <span className="order-1 min-w-0">
                            <span className="block truncate text-xs font-medium">
                              #{o.number}
                            </span>
                            <span className="mt-0.5 block text-[10px] text-zinc-500">
                              {fmtShort(o.createdAt)}
                            </span>
                          </span>
                          <span className="order-3 flex min-w-0 items-center gap-2 md:order-2">
                            <span
                              aria-hidden
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 font-anton text-[10px] text-gray-400"
                            >
                              {initials(o.customerName)}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-xs">{o.customerName}</span>
                              <span className="mt-0.5 block truncate text-[10px] text-zinc-500">
                                {o.itemName}
                              </span>
                            </span>
                          </span>
                          <span className="order-4 text-right text-xs md:order-3 md:text-left">
                            {rupiah(o.total)}
                          </span>
                          <span className="order-2 justify-self-end md:order-4 md:justify-self-start">
                            <StatusBadge status={o.status} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section className="self-start border border-zinc-200 bg-stone-50 p-5 md:p-6">
              <h2 className="font-anton text-xl uppercase leading-none">Low stock</h2>
              <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
                Restock before the weekend
              </p>
              {!data ? (
                <p className="mt-4 text-xs text-zinc-500">Loading...</p>
              ) : data.lowStock.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500">Nothing is running low.</p>
              ) : (
                <ul className="mt-3">
                  {data.lowStock.map((a) => (
                    <li key={`${a.productId}-${a.size}`}>
                      <Link
                        to={`/admin/inventory?q=${encodeURIComponent(a.name)}`}
                        className="flex items-center gap-3 border-b border-zinc-200 py-3 transition-opacity hover:opacity-60"
                      >
                        <span
                          aria-hidden
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                            a.qty === 0 ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          <i className="ri-alert-line text-base leading-none"></i>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium">{a.name}</span>
                          <span className="mt-0.5 block text-[10px] text-zinc-500">
                            {a.size === "-" ? "One size" : a.size} · {a.qty} left
                          </span>
                        </span>
                        <i aria-hidden className="ri-arrow-right-up-line text-zinc-400"></i>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                to="/admin/inventory"
                className="mt-6 inline-flex items-center gap-2 bg-neutral-900 px-5 py-3.5 text-[10px] font-medium uppercase text-white transition-colors hover:bg-neutral-800 md:text-xs"
              >
                <i aria-hidden className="ri-box-3-line text-base leading-none"></i>
                Open inventory
              </Link>
            </section>
          </div>
        </>
      )}
    </>
  );
};

export default AdminDashboard;