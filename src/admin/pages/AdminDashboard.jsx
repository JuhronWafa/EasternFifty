import { useOutletContext } from "react-router-dom";
import { USE_MOCK } from "../../services/adminApi";
import AdminPageHeader from "../AdminPageHeader";
import StatCard from "../StatCard";

const AUTO_CANCEL_HOURS = 24;

const hoursLeft = (createdAt) => {
  const end = new Date(createdAt).getTime() + AUTO_CANCEL_HOURS * 3600 * 1000;
  return Math.max(0, Math.ceil((end - Date.now()) / 3600 / 1000));
};

// Data ringkasan diambil sekali oleh AdminLayout dan dibagikan lewat Outlet.
const AdminDashboard = () => {
  const { summary, summaryError, reloadSummary } = useOutletContext();
  const loading = !summary && !summaryError;

  return (
    <>
      <AdminPageHeader
        section="Overview"
        title="Full time. Full view."
        subtitle="What needs your attention across the Eastern Fifty store."
      >
        {USE_MOCK && (
          <span className="bg-zinc-200 px-3 py-1.5 text-[10px] uppercase text-zinc-600">
            Sample data
          </span>
        )}
      </AdminPageHeader>

      {summaryError ? (
        <div className="mt-8">
          <p role="alert" className="text-xs text-red-600 md:text-sm">
            {summaryError}
          </p>
          <button
            type="button"
            onClick={reloadSummary}
            className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-6">
          <StatCard
            dark
            to="/admin/orders?status=pending_payment"
            label="Awaiting payment"
            icon="ri-time-line"
            loading={loading}
            value={summary?.awaitingPayment}
            note={
              summary?.oldestAwaitingAt
                ? `Oldest auto-cancels in about ${hoursLeft(summary.oldestAwaitingAt)}h`
                : "Nothing waiting"
            }
          />
          <StatCard
            to="/admin/orders?status=paid"
            label="To pack"
            icon="ri-archive-line"
            loading={loading}
            value={summary?.toPack}
            note="Paid or being processed"
          />
          <StatCard
            to="/admin/inventory"
            label="Low stock"
            icon="ri-alert-line"
            loading={loading}
            value={summary?.lowStockCount}
            note={`Sizes with ${summary?.lowStockLimit} or fewer left`}
          />
        </div>
      )}

      <div className="mt-8 border border-zinc-200 bg-stone-50 p-6">
        <p className="text-xs text-zinc-500 md:text-sm">
          Revenue, recent orders and top categories will appear here once the
          Orders and Products pages are built.
        </p>
      </div>
    </>
  );
};

export default AdminDashboard;