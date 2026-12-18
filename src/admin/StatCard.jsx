import { Link } from "react-router-dom";

// Kartu statistik. dark = kartu hitam (kartu pertama di Figma).
const StatCard = ({
  label,
  value,
  note,
  icon,
  dark = false,
  loading = false,
  to,
}) => {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p
          className={`text-[10px] font-medium uppercase tracking-wide ${dark ? "text-zinc-400" : "text-zinc-500"}`}
        >
          {label}
        </p>
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full ${dark ? "bg-gray-500 text-white" : "bg-zinc-200 text-zinc-600"}`}
        >
          <i aria-hidden className={`${icon} text-base leading-none`}></i>
        </span>
      </div>
      <p
        className={`mt-6 font-anton text-5xl leading-none ${dark ? "text-gray-400" : "text-black"}`}
      >
        {loading ? "-" : value}
      </p>
      <p
        className={`mt-3 min-h-4 text-[10px] md:text-xs ${dark ? "text-zinc-400" : "text-zinc-500"}`}
      >
        {loading ? "" : note}
      </p>
    </>
  );

  const base = `flex flex-col p-6 transition-colors ${
    dark
      ? "bg-neutral-900 hover:bg-neutral-800"
      : "border border-zinc-200 bg-stone-50 hover:bg-zinc-200"
  }`;

  if (!to) return <div className={base}>{body}</div>;
  return (
    <Link to={to} className={base}>
      {body}
    </Link>
  );
};

export default StatCard;