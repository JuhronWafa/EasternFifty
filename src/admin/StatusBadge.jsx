import { STATUS_LABEL } from "./orderStatus";

const STYLES = {
  pending_payment: "bg-amber-100 text-amber-800",
  paid: "bg-gray-500 text-white",
  processing: "bg-zinc-200 text-zinc-700",
  shipped: "bg-neutral-900 text-white",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-medium ${STYLES[status] ?? STYLES.processing}`}
  >
    <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current"></span>
    {STATUS_LABEL[status] ?? status}
  </span>
);

export default StatusBadge;