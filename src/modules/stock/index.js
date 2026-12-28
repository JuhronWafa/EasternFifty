import { db } from "../db.js";

export class StockError extends Error {}

// Kurangi stok untuk baris pesanan. Harus dipanggil di dalam transaksi.
// lines: [{ productId, name, size, qty }]
export async function reserveStock(conn, lines) {
  const need = new Map();
  for (const l of lines) {
    const key = `${l.productId}|${l.size}`;
    const prev = need.get(key);
    need.set(key, { ...l, qty: (prev?.qty ?? 0) + l.qty });
  }
  // Urutan tetap supaya dua pesanan bersamaan tidak saling mengunci (deadlock)
  const sorted = [...need.values()].sort(
    (a, b) => a.productId - b.productId || a.size.localeCompare(b.size),
  );
  for (const n of sorted) {
    const [r] = await conn.query(
      `UPDATE product_stock SET stock = stock - ?
       WHERE product_id = ? AND size = ? AND stock >= ?`,
      [n.qty, n.productId, n.size, n.qty],
    );
    if (r.affectedRows === 0) {
      const sizeLabel = n.size !== "-" ? ` (size ${n.size})` : "";
      throw new StockError(`Not enough stock for ${n.name}${sizeLabel}.`);
    }
  }
}

// Kembalikan stok semua barang di satu pesanan. Harus di dalam transaksi.
export async function restoreStock(conn, orderId) {
  await conn.query(
    `UPDATE product_stock ps
     JOIN (
       SELECT product_id, size, SUM(qty) AS qty
       FROM order_items
       WHERE order_id = ? AND product_id IS NOT NULL
       GROUP BY product_id, size
     ) oi ON oi.product_id = ps.product_id AND oi.size = ps.size
     SET ps.stock = ps.stock + oi.qty`,
    [orderId],
  );
}

const CANCELLABLE = ["pending_payment", "paid", "processing"];

// Batalkan pesanan: status, riwayat, dan stok dalam satu transaksi.
// changedBy = id admin (atau null untuk sistem). Aman dipanggil dua kali:
// pesanan yang sudah dibatalkan tidak mengembalikan stok lagi.
export async function cancelOrder(
  orderId,
  changedBy = null,
  { onlyFrom = CANCELLABLE } = {},
) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      "SELECT id, status FROM orders WHERE id = ? FOR UPDATE",
      [orderId],
    );
    const order = rows[0];
    if (!order) {
      await conn.rollback();
      return { ok: false, reason: "not_found" };
    }
    if (!onlyFrom.includes(order.status)) {
      await conn.rollback();
      return { ok: false, reason: "not_cancellable" };
    }
    await restoreStock(conn, orderId);
    await conn.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [
      orderId,
    ]);
    await conn.query(
      "INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, 'cancelled', ?)",
      [orderId, changedBy],
    );
    await conn.commit();
    return { ok: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// Batalkan pesanan yang tidak dibayar dalam `hours` jam
export async function cancelExpiredOrders(hours = 24) {
  const [rows] = await db.query(
    `SELECT id FROM orders
     WHERE status = 'pending_payment'
       AND created_at < NOW() - INTERVAL ? HOUR
     ORDER BY id
     LIMIT 100`,
    [hours],
  );
  let cancelled = 0;
  for (const { id } of rows) {
    const res = await cancelOrder(id, null, { onlyFfrom: ["pending_payment"] });
    if (res.ok) cancelled += 1;
  }
  return cancelled;
}

export function startExpiryJob({ hours = 24, everyMinutes = 10 } = {}) {
  const run = async () => {
    try {
      const n = await cancelExpiredOrders(hours);
      if (n > 0) console.log(`Auto-cancelled ${n} unpaid order(s).`);
    } catch (err) {
      console.error("Expiry job failed:", err);
    }
  };
  run();
  setInterval(run, everyMinutes * 60 * 1000).unref();
}
