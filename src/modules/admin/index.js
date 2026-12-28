import { Router } from "express";
import { db } from "../db.js";
import { requireAuth } from "../auth/index.js";
import { cancelOrder } from "../stock/index.js";

const STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "completed",
  "cancelled",
];
const NEXT_STATUS = {
  pending_payment: "paid",
  paid: "processing",
  processing: "shipped",
  shipped: "completed",
};

// TODO: samakan title/desc dengan yang tampil di halaman Checkout
const DELIVERY = {
  regular: { id: "regular", title: "Regular", desc: "" },
  express: { id: "express", title: "Express", desc: "" },
};
const PAYMENT = { jago: "Jago", gopay: "GoPay", qris: "QRIS" };

// Sementara tetap. Nanti dibaca dari tabel settings (tahap 5).
const getLowStockLimit = async () => 5;

// WIB selalu UTC+7 (tanpa DST)
const WIB = 7 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const startOfToday = () =>
  new Date(Math.floor((Date.now() + WIB) / DAY) * DAY - WIB);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required." });
  }
  next();
}

const queryText = (value) => {
  if (value === undefined) return "";
  if (typeof value !== "string") throw new HttpError(400, "Invalid query.");
  return value.trim();
};

const positiveInt = (value, fallback) => {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) {
    throw new HttpError(400, "Invalid page or pageSize.");
  }
  return n;
};

const shippingFields = (body) => {
  const courier =
    typeof body.courier === "string" ? body.courier.trim() : "";
  const trackingNumber =
    typeof body.trackingNumber === "string" ? body.trackingNumber.trim() : "";
  if (!courier || courier.length > 50) {
    throw new HttpError(422, "Enter a courier (max 50 characters).");
  }
  if (!trackingNumber || trackingNumber.length > 100) {
    throw new HttpError(422, "Enter a tracking number (max 100 characters).");
  }
  return { courier, trackingNumber };
};

async function findOrderId(number) {
  const [rows] = await db.query(
    "SELECT id FROM orders WHERE order_number = ?",
    [number],
  );
  if (rows.length === 0) throw new HttpError(404, "Order not found.");
  return rows[0].id;
}

async function getOrder(number) {
  const [orders] = await db.query(
    "SELECT * FROM orders WHERE order_number = ?",
    [number],
  );
  const o = orders[0];
  if (!o) throw new HttpError(404, "Order not found.");

  const [items] = await db.query(
    `SELECT product_name, image_url, size, color, qty, unit_price
     FROM order_items WHERE order_id = ? ORDER BY id`,
    [o.id],
  );
  const [history] = await db.query(
    `SELECT h.status, h.created_at, u.id AS admin_id, u.name AS admin_name
     FROM order_status_history h
     LEFT JOIN users u ON u.id = h.changed_by AND u.role = 'admin'
     WHERE h.order_id = ?
     ORDER BY h.created_at, h.id`,
    [o.id],
  );

  return {
    number: o.order_number,
    createdAt: o.created_at,
    status: o.status,
    history: history.map((h) => ({
      status: h.status,
      at: h.created_at,
      changedBy: h.admin_id ? { id: h.admin_id, name: h.admin_name } : null,
    })),
    customer: {
      email: o.customer_email,
      phone: o.customer_phone,
      name: o.customer_name,
    },
    address: {
      street: o.ship_street,
      district: o.ship_district,
      city: o.ship_city,
      province: o.ship_province,
      postal: o.ship_postal,
    },
    note: o.note,
    delivery: DELIVERY[o.delivery_method],
    payment: PAYMENT[o.payment_method],
    paymentId: o.payment_method,
    discountCode: o.discount_code,
    items: items.map((i) => ({
      name: i.product_name,
      image: i.image_url,
      size: i.size,
      color: i.color,
      qty: i.qty,
      price: i.unit_price,
    })),
    subtotal: o.subtotal,
    discount: o.discount_amount,
    shipping: o.shipping_fee,
    total: o.total,
    courier: o.courier,
    trackingNumber: o.tracking_number,
  };
}

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/dashboard", async (req, res) => {
  const lowStockLimit = await getLowStockLimit();

  const [[orders]] = await db.query(
    `SELECT
       SUM(status = 'pending_payment') AS awaiting,
       MIN(CASE WHEN status = 'pending_payment' THEN created_at END) AS oldest,
       SUM(status IN ('paid', 'processing')) AS toPack
     FROM orders`,
  );
  const [[stock]] = await db.query(
    `SELECT COUNT(*) AS low
     FROM product_stock ps
     JOIN products p ON p.id = ps.product_id
     WHERE p.is_active = 1 AND ps.stock <= ?`,
    [lowStockLimit],
  );

  res.json({
    awaitingPayment: Number(orders.awaiting ?? 0),
    oldestAwaitingAt: orders.oldest,
    toPack: Number(orders.toPack ?? 0),
    lowStockCount: Number(stock.low),
    lowStockLimit,
  });
});

router.get("/orders", async (req, res) => {
  const status = queryText(req.query.status);
  const q = queryText(req.query.q);
  let page = positiveInt(req.query.page, 1);
  const pageSize = Math.min(positiveInt(req.query.pageSize, 10), 100);

  if (status && !STATUSES.includes(status)) {
    throw new HttpError(400, "Unknown status.");
  }

  const where = [];
  const params = [];
  if (status) {
    where.push("o.status = ?");
    params.push(status);
  }
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    where.push("(o.order_number LIKE ? OR o.customer_email LIKE ?)");
    params.push(like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM orders o ${whereSql}`,
    params,
  );
  page = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));

  const [rows] = await db.query(
    `SELECT o.order_number, o.created_at, o.status,
            o.customer_name, o.customer_email, o.total,
            (SELECT COALESCE(SUM(qty), 0) FROM order_items
             WHERE order_id = o.id) AS item_count
     FROM orders o ${whereSql}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize],
  );

  const counts = { all: 0 };
  for (const s of STATUSES) counts[s] = 0;
  const [grouped] = await db.query(
    "SELECT status, COUNT(*) AS n FROM orders GROUP BY status",
  );
  for (const g of grouped) {
    counts[g.status] = g.n;
    counts.all += g.n;
  }

  const [[{ newToday }]] = await db.query(
    "SELECT COUNT(*) AS newToday FROM orders WHERE created_at >= ?",
    [startOfToday()],
  );

  res.json({
    items: rows.map((r) => ({
      number: r.order_number,
      createdAt: r.created_at,
      status: r.status,
      customer: { name: r.customer_name, email: r.customer_email },
      total: r.total,
      itemCount: Number(r.item_count),
    })),
    total,
    page,
    pageSize,
    counts,
    newToday,
  });
});

router.get("/orders/:number", async (req, res) => {
  res.json(await getOrder(req.params.number));
});

router.put("/orders/:number/status", async (req, res) => {
  const body = req.body ?? {};
  const { status } = body;

  if (status === "cancelled") {
    throw new HttpError(422, "Use the cancel action to cancel an order.");
  }
  if (!STATUSES.includes(status)) {
    throw new HttpError(422, "Unknown status.");
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      "SELECT id, status FROM orders WHERE order_number = ? FOR UPDATE",
      [req.params.number],
    );
    const order = rows[0];
    if (!order) throw new HttpError(404, "Order not found.");
    if (NEXT_STATUS[order.status] !== status) {
      throw new HttpError(
        409,
        `Cannot change status from ${order.status} to ${status}.`,
      );
    }

    if (status === "shipped") {
      const { courier, trackingNumber } = shippingFields(body);
      await conn.query(
        "UPDATE orders SET status = ?, courier = ?, tracking_number = ? WHERE id = ?",
        [status, courier, trackingNumber, order.id],
      );
    } else {
      await conn.query("UPDATE orders SET status = ? WHERE id = ?", [
        status,
        order.id,
      ]);
    }
    await conn.query(
      "INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, ?, ?)",
      [order.id, status, req.user.id],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  res.json(await getOrder(req.params.number));
});

router.post("/orders/:number/cancel", async (req, res) => {
  const id = await findOrderId(req.params.number);
  const result = await cancelOrder(id, req.user.id);
  if (!result.ok) {
    if (result.reason === "not_found") {
      throw new HttpError(404, "Order not found.");
    }
    throw new HttpError(409, "This order can no longer be cancelled.");
  }
  res.json(await getOrder(req.params.number));
});

router.put("/orders/:number/shipping", async (req, res) => {
  const { courier, trackingNumber } = shippingFields(req.body ?? {});
  const id = await findOrderId(req.params.number);
  const [result] = await db.query(
    "UPDATE orders SET courier = ?, tracking_number = ? WHERE id = ? AND status = 'shipped'",
    [courier, trackingNumber, id],
  );
  if (result.affectedRows === 0) {
    throw new HttpError(409, "Shipping can only be edited while shipped.");
  }
  res.json(await getOrder(req.params.number));
});

router.use((req, res) => {
  res.status(404).json({ message: "Endpoint not found." });
});

router.use((err, req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message });
  }
  console.error(err);
  res.status(500).json({ message: "Something went wrong." });
});

export default router;