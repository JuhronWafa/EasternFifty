import { useState } from "react";
import { formatRupiah as rupiah } from "../utils/format";

const W = 1000;
const H = 240;
const PAD = 10;

// Grafik area pendapatan dari SVG biasa (tanpa library). points = [{ label, value }]
const RevenueChart = ({ points }) => {
  const [hover, setHover] = useState(null);
  const n = points.length;

  if (n === 0) {
    return (
      <p className="flex h-60 items-center justify-center text-xs text-zinc-500">
        No sales in this period.
      </p>
    );
  }

  const max = Math.max(1, ...points.map((p) => p.value));
  const x = (i) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v) => H - PAD - (v / max) * (H - PAD * 2);
  const line = points
    .map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${x(n - 1).toFixed(1)} ${H} L${x(0).toFixed(1)} ${H} Z`;

  const step = n > 12 ? Math.ceil(n / 6) : 1;
  const hp = hover != null ? points[hover] : null;
  const leftPct = hover != null ? (x(hover) / W) * 100 : 0;
  const topPct = hp ? (y(hp.value) / H) * 100 : 0;
  const peak = points.reduce((a, b) => (b.value > a.value ? b : a), points[0]);

  return (
    <div>
      <div className="relative h-60" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden
        >
          {[0.25, 0.5, 0.75].map((f) => (
            <line
              key={f}
              x1="0"
              x2={W}
              y1={H * f}
              y2={H * f}
              className="stroke-zinc-200"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={area} className="fill-gray-400/25" />
          <path
            d={line}
            className="fill-none stroke-neutral-900"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Area sentuh per titik */}
        {points.map((p, i) => (
          <div
            key={`${p.label}-${i}`}
            className="absolute top-0 h-full"
            style={{
              left: `${(x(i) / W) * 100}%`,
              width: `${100 / n}%`,
              transform: "translateX(-50%)",
            }}
            onMouseEnter={() => setHover(i)}
            onTouchStart={() => setHover(i)}
          />
        ))}

        {hp && (
          <>
            <span
              aria-hidden
              className="pointer-events-none absolute top-0 h-full w-px bg-zinc-400"
              style={{ left: `${leftPct}%` }}
            ></span>
            <span
              aria-hidden
              className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-neutral-900"
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
            ></span>
            <div
              role="status"
              className={`pointer-events-none absolute top-0 z-10 whitespace-nowrap bg-neutral-900 px-3 py-2 text-[10px] text-white ${
                leftPct < 20 ? "" : leftPct > 80 ? "-translate-x-full" : "-translate-x-1/2"
              }`}
              style={{ left: `${leftPct}%` }}
            >
              <p className="text-zinc-400">{hp.label}</p>
              <p className="font-medium">{rupiah(hp.value)}</p>
            </div>
          </>
        )}
      </div>

      <div className="relative mt-2 h-4 text-[10px] text-zinc-500">
        {points.map(
          (p, i) =>
            i % step === 0 && (
              <span
                key={`${p.label}-${i}`}
                className={`absolute whitespace-nowrap ${i === 0 ? "" : i === n - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${(x(i) / W) * 100}%` }}
              >
                {p.label}
              </span>
            ),
        )}
      </div>

      <p className="sr-only">
        Revenue chart. The highest point is {peak.label} with {rupiah(peak.value)}.
      </p>
    </div>
  );
};

export default RevenueChart;