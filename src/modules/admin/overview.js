import { Router } from "express";
import { db } from "../db.js";
import {
  HttpError,
  queryText,
  getLowStockLimit,
  loadCatalog,
  lowRows,
} from "./helpers.js";

const REVENUE_STATUSES = ["paid", "processing", "shipped", "completed"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// WIB selalu UTC+7. Geser dulu, lalu baca dengan getUTC*
const WIB = 7 * 60 * 60 * 1000;
const toWib = (date) => new Date(date.getTime() + WIB);
// Pukul 00:00 WIB. Bulan atau tanggal di luar rentang otomatis digeser
const wibMidnight = (y, m, d) => new Date(Date.UTC(y, m, d) - WIB);
const today = () => {
  const now = toWib(new Date());
  return [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()];
};

const change = (now, before) =>
  before === 0 ? null : ((now - before) / before) * 100;

const router = Router();

router.get("/overview", async (req, res) => {
  const [y, m, d] = today();
  const monthStart = wibMidnight(y, m, 1);
  const prevStart = wibMidnight(y, m - 1, 1);
  // Lama periode yang sama di bulan lalu, tidak melewati akhir bulan lalu
  const prevEnd = new Date(
    Math.min(
      prevStart.getTime() + (Date.now() - monthStart.getTime()),
      monthStart.getTime(),
    ),
  );

  const periodTotals = async (from, to) => {
    const [[row]] = await db.query(
      `SELECT
         COALESCE(SUM(IF(status IN (?), total, 0)), 0) AS revenue,
         COALESCE(SUM(status <> 'cancelled'), 0) AS orders
       FROM orders
       WHERE created_at >= ? AND created_at < ?`,
      [REVENUE_STATUSES, from, to],
    );
    return { revenue: Number(row.revenue), orders: Number(row.orders) };
  };
  const current = await periodTotals(monthStart, wibMidnight(y, m + 1, 1));
  const previous = await periodTotals(prevStart, prevEnd);

  const [[products]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(created_at >= ?), 0) AS added
     FROM products WHERE is_active = 1`,
    [monthStart],
  );
  const [[customers]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(created_at >= ?), 0) AS added
     FROM users WHERE role = 'customer'`,
    [monthStart],
  );

  const [categories] = await db.query(
    `SELECT c.name, SUM(oi.unit_price * oi.qty) AS revenue
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN products p ON p.id = oi.product_id
     JOIN categories c ON c.id = p.category_id
     WHERE o.status IN (?) AND o.created_at >= ?
     GROUP BY c.id, c.name
     ORDER BY revenue DESC, c.name
     LIMIT 5`,
    [REVENUE_STATUSES, wibMidnight(y, m, d - 29)],
  );

  const [sales] = await db.query(
    `SELECT o.order_number, o.created_at, o.customer_name, o.total, o.status,
            (SELECT product_name FROM order_items
             WHERE order_id = o.id ORDER BY id LIMIT 1) AS item_name,
            (SELECT COUNT(*) FROM order_items
             WHERE order_id = o.id) AS line_count
     FROM orders o
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT 5`,
  );

  const limit = await getLowStockLimit();
  const lowStock = lowRows(await loadCatalog(limit), limit).slice(0, 4);

  res.json({
    totals: {
      revenue: current.revenue,
      revenueChange: change(current.revenue, previous.revenue),
      orders: current.orders,
      ordersChange: change(current.orders, previous.orders),
      products: Number(products.total),
      newProducts: Number(products.added),
      customers: Number(customers.total),
      newCustomers: Number(customers.added),
    },
    categories: categories.map((c) => ({
      name: c.name,
      revenue: Number(c.revenue),
    })),
    recentSales: sales.map((s) => ({
      number: s.order_number,
      createdAt: s.created_at,
      customerName: s.customer_name,
      itemName:
        (s.item_name ?? "") +
        (s.line_count > 1 ? ` +${s.line_count - 1} more` : ""),
      total: s.total,
      status: s.status,
    })),
    lowStock,
  });
});

router.get("/revenue", async (req, res) => {
  const range = queryText(req.query.range) || "12m";
  if (!["7d", "30d", "12m"].includes(range)) {
    throw new HttpError(400, "Unknown range.");
  }

  const [y, m, d] = today();
  const monthly = range === "12m";
  const count = monthly ? 12 : range === "7d" ? 7 : 30;

  // Kunci pengelompokan: bulan atau tanggal menurut WIB
  const keyOf = (date) => {
    const w = toWib(date);
    return w.toISOString().slice(0, monthly ? 7 : 10);
  };
  const buckets = Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i;
    const start = monthly
      ? wibMidnight(y, m - back, 1)
      : wibMidnight(y, m, d - back);
    const w = toWib(start);
    const label = monthly
      ? MONTHS[w.getUTCMonth()]
      : range === "7d"
        ? DAYS[w.getUTCDay()]
        : `${w.getUTCDate()} ${MONTHS[w.getUTCMonth()]}`;
    return { start, key: keyOf(start), label };
  });

  const [rows] = await db.query(
    `SELECT created_at, total FROM orders
     WHERE status IN (?) AND created_at >= ?`,
    [REVENUE_STATUSES, buckets[0].start],
  );
  const sums = new Map();
  for (const r of rows) {
    const key = keyOf(r.created_at);
    sums.set(key, (sums.get(key) ?? 0) + r.total);
  }

  res.json({
    range,
    points: buckets.map((b) => ({ label: b.label, value: sums.get(b.key) ?? 0 })),
  });
});

export default router;