// Tombol halaman (sebelumnya, nomor, berikutnya). Dipakai tabel admin.
const Pagination = ({ page, pages, onChange }) => {
  if (pages <= 1) return null;
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  const btn =
    "flex h-8 min-w-8 items-center justify-center border border-zinc-300 bg-white px-2 text-[10px] transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 md:text-xs";
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={btn}
      >
        <i aria-hidden className="ri-arrow-left-s-line"></i>
      </button>
      {nums.map((n) => (
        <button
          key={n}
          type="button"
          aria-current={n === page ? "page" : undefined}
          onClick={() => onChange(n)}
          className={`${btn} ${n === page ? "border-black bg-black text-white hover:bg-black" : ""}`}
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        className={btn}
      >
        <i aria-hidden className="ri-arrow-right-s-line"></i>
      </button>
    </div>
  );
};

export default Pagination;
