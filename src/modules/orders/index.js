import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { randomInt } from "node:crypto";
import { db } from "../db.js";
import { requireAuth } from "../auth/index.js";
import { resolveDistrict } from "../regions/index.js";
import { findDiscount } from "../discounts/index.js";
import { StockError, reserveStock, cancelOrder } from "../stock/index.js";
import {
  DELIVERY_METHODS,
  PAYMENT_TITLES,
  calcTotals,
} from "../../shared/pricing.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/;
const MAX_LINES = 20;
const MAX_QTY = 10;

const text = (v) => (typeof v === "string" ? v.trim() : "");

// Kolom JSON bisa datang sebagai array (MySQL) atau teks (MariaDB)
const asArray = (v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const makeOrderNumber = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `EF-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${randomInt(10000, 100000)}`;
};

const withTransaction = async (fn) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

// Bentuk pesanan yang dipakai frontend (sama dengan objek order di Checkout)
const toOrder = (o, items, history) => ({
  number: o.order_number,
  createdAt: o.created_at,
  status: o.status,
  history: history.map((h) => ({ status: h.status, at: h.created_at })),
  customer: {
    email: o.customer_email,
    phone: o.customer_phone,
    name: o.customer_name,
  },
  address: {
    street: o.ship_street,
    district: o.ship_district ?? "",
    city: o.ship_city,
    province: o.ship_province,
    postal: o.ship_postal,
  },
  note: o.note ?? "",
  delivery: { ...DELIVERY_METHODS[o.delivery_method] },
  payment: PAYMENT_TITLES[o.payment_method],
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
});

const loadFull = async (conn, orderRow) => {
  const [items] = await conn.query(
    `SELECT product_name, image_url, size, color, qty, unit_price
     FROM order_items WHERE order_id = ? ORDER BY id`,
    [orderRow.id],
  );
  const [history] = await conn.query(
    "SELECT status, created_at FROM order_status_history WHERE order_id = ? ORDER BY id",
    [orderRow.id],
  );
  return toOrder(orderRow, items, history);
};

const bad = (res, message, status = 400) =>
  res.status(status).json({ message });

const createLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

const router = Router();

// Buat pesanan. Harga, total, dan nama wilayah SELALU dihitung server;
// yang dipercaya dari browser hanya pilihan produk, ukuran, jumlah, dan data penerima.
router.post("/", createLimiter, requireAuth, async (req, res) => {
  const b = req.body ?? {};

  const email = text(b.email).toLowerCase();
  const phone = text(b.phone);
  const name = text(b.name);
  const street = text(b.street);
  const postal = text(b.postal);
  const note = text(b.note);
  const deliveryId = text(b.delivery);
  const paymentId = text(b.payment);

  if (!EMAIL_RE.test(email) || email.length > 255)
    return bad(res, "Enter a valid email address.");
  if (phone.length > 20 || !PHONE_RE.test(phone.replace(/[\s-]/g, "")))
    return bad(res, "Enter a valid mobile number, e.g. 0812 3456 7890.");
  if (name.length < 3 || name.length > 100)
    return bad(res, "Enter your full name.");
  if (street.length < 10 || street.length > 255)
    return bad(res, "Enter your full address (street, number, RT/RW).");
  const region = resolveDistrict(text(b.districtId));
  if (!region) return bad(res, "Select the province, city and district.");
  if (!/^\d{5}$/.test(postal)) return bad(res, "Postal code must be 5 digits.");
  if (note.length > 500) return bad(res, "The order note is too long.");
  if (!DELIVERY_METHODS[deliveryId])
    return bad(res, "Select a delivery method.");
  if (!PAYMENT_TITLES[paymentId]) return bad(res, "Select a payment method.");

  // Baris keranjang
  if (
    !Array.isArray(b.items) ||
    b.items.length === 0 ||
    b.items.length > MAX_LINES
  ) {
    return bad(res, "Your cart is empty.");
  }
  const lines = [];
  for (const it of b.items) {
    const productId = Number(it?.productId);
    const qty = Number(it?.qty);
    if (
      !Number.isInteger(productId) ||
      productId < 1 ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > MAX_QTY
    ) {
      return bad(res, "An item in your cart is invalid.");
    }
    lines.push({ productId, qty, size: text(it?.size) || "-" });
  }

  const ids = [...new Set(lines.map((l) => l.productId))];
  const [products] = await db.query(
    `SELECT id, name, variant, price, image_url, sizes
     FROM products
     WHERE is_active = 1 AND id IN (?)`,
    [ids],
  );
  const byId = new Map(products.map((p) => [p.id, p]));

  for (const line of lines) {
    const p = byId.get(line.productId);
    if (!p) {
      return bad(
        res,
        "An item in your cart is no longer available. Please review your cart.",
      );
    }
    const sizes = asArray(p.sizes);
    if (sizes.length > 0) {
      if (!sizes.includes(line.size))
        return bad(res, `Select a valid size for ${p.name}.`);
    } else {
      line.size = "-";
    }
  }

  const priced = lines.map((line) => {
    const p = byId.get(line.productId);
    return {
      productId: p.id,
      name: p.name,
      image: p.image_url,
      size: line.size,
      color: p.variant,
      qty: line.qty,
      unitPrice: Math.round(Number(p.price)),
    };
  });
  const subtotal = priced.reduce((s, i) => s + i.unitPrice * i.qty, 0);

  let discount = null;
  if (text(b.discountCode)) {
    discount = await findDiscount(db, b.discountCode);
    if (!discount) return bad(res, "This code isn't valid.");
  }

  const totals = calcTotals({
    subtotal,
    percent: discount?.percent ?? 0,
    deliveryId,
  });

  const userId = req.user.id;

  const order = await withTransaction(async (conn) => {
    await reserveStock(conn, priced);
    let orderId;
    for (let attempt = 0; ; attempt++) {
      try {
        const [result] = await conn.query(
          `INSERT INTO orders
             (order_number, user_id, status, customer_name, customer_email,
              customer_phone, ship_street, ship_district, ship_city,
              ship_province, ship_postal, note, delivery_method,
              payment_method, discount_code, subtotal, discount_amount,
              shipping_fee, total)
           VALUES (?, ?, 'pending_payment', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            makeOrderNumber(),
            userId,
            name,
            email,
            phone,
            street,
            region.district.name,
            region.regency.name,
            region.province.name,
            postal,
            note || null,
            deliveryId,
            paymentId,
            discount?.code ?? null,
            totals.subtotal,
            totals.discount,
            totals.shipping,
            totals.total,
          ],
        );
        orderId = result.insertId;
        break;
      } catch (err) {
        // Nomor pesanan bentrok (sangat jarang): coba nomor lain
        if (err.code !== "ER_DUP_ENTRY" || attempt >= 4) throw err;
      }
    }

    await conn.query(
      `INSERT INTO order_items
         (order_id, product_id, product_name, image_url, size, color, qty, unit_price)
       VALUES ?`,
      [
        priced.map((i) => [
          orderId,
          i.productId,
          i.name,
          i.image,
          i.size,
          i.color,
          i.qty,
          i.unitPrice,
        ]),
      ],
    );
    await conn.query(
      "INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, 'pending_payment', ?)",
      [orderId, userId],
    );

    const [rows] = await conn.query("SELECT * FROM orders WHERE id = ?", [
      orderId,
    ]);
    return loadFull(conn, rows[0]);
  }).catch((err) => {
    if (err instanceof StockError) return err;
    throw err;
  });

  if (order instanceof StockError) return bad(res, order.message, 409);
  res.status(201).json(order);
});

// Lacak pesanan: perlu nomor pesanan DAN email yang dipakai saat memesan
router.post("/track", trackLimiter, requireAuth, async (req, res) => {
  const number = text(req.body?.number).toUpperCase();
  const email = text(req.body?.email).toLowerCase();

  if (!number || !email) {
    return bad(res, "Enter your order number and email.");
  }

  const NOT_FOUND =
    "We couldn't find an order with those details. Check your order number and email.";
  if (number.length > 30 || email.length > 255) return bad(res, NOT_FOUND, 404);

  const [rows] = await db.query(
    "SELECT * FROM orders WHERE order_number = ? AND LOWER(customer_email) = ? AND user_id = ?",
    [number, email, req.user.id],
  );
  if (rows.length === 0) return bad(res, NOT_FOUND, 404);

  res.json(await loadFull(db, rows[0]));
});

// Daftar pesanan milik pengguna yang login (untuk halaman Account)
router.get("/", requireAuth, async (req, res) => {
  const [rows] = await db.query(
    `SELECT order_number, created_at, status, total
     FROM orders
     WHERE user_id = ?
     ORDER BY id DESC
     LIMIT 50`,
    [req.user.id],
  );
  res.json(
    rows.map((r) => ({
      number: r.order_number,
      createdAt: r.created_at,
      status: r.status,
      total: r.total,
    })),
  );
});

// Pembeli hanya boleh membatalkan pesanannya sendiri yang belum dibayar
router.post("/:number/cancel", requireAuth, async (req, res) => {
  const [rows] = await db.query(
    "SELECT id FROM orders WHERE order_number = ? AND user_id = ?",
    [req.params.number, req.user.id],
  );
  if (rows.length === 0) return bad(res, "Order not found.", 404);

  const result = await cancelOrder(rows[0].id, null, {
    onlyFrom: ["pending_payment"],
  });
  if (!result.ok) {
    return bad(res, "This order can no longer be cancelled.", 409);
  }

  const [updated] = await db.query("SELECT * FROM orders WHERE id = ?", [
    rows[0].id,
  ]);
  res.json(await loadFull(db, updated[0]));
});

// Detail satu pesanan milik pengguna yang login
router.get("/:number", requireAuth, async (req, res) => {
  const [rows] = await db.query(
    "SELECT * FROM orders WHERE order_number = ? AND user_id = ?",
    [req.params.number, req.user.id],
  );
  if (rows.length === 0) return bad(res, "Order not found.", 404);
  res.json(await loadFull(db, rows[0]));
});

export default router;
