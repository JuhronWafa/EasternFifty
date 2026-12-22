// Lencana status stok produk. level = "in" | "low" | "out". active = false menampilkan "Inactive".
const BADGE = {
  in: ["In stock", "bg-green-100 text-green-800"],
  low: ["Low stock", "bg-amber-100 text-amber-800"],
  out: ["Out of stock", "bg-red-100 text-red-700"],
  inactive: ["Inactive", "bg-zinc-200 text-zinc-600"],
};

const StockBadge = ({ level, active = true }) => {
  const [text, cls] = BADGE[active ? level : "inactive"] ?? BADGE.in;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-medium ${cls}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current"></span>
      {text}
    </span>
  );
};

export default StockBadge;
