import { Router } from "express";
import { db } from "../db.js";
import { HttpError } from "./helpers.js";

// expires_at disimpan sebagai jam toko (WIB)
const SELECT_DISCOUNTS = `
  SELECT d.id, d.code, d.percent, d.is_active, d.created_at,
         DATE_FORMAT(d.expires_at, '%Y-%m-%dT%H:%i:%s') AS expires_at,
         (SELECT COUNT(*) FROM orders o
          WHERE o.discount_code = d.code AND o.status <> 'cancelled') AS used_count
  FROM discount_codes d
`;

const toItem = (r) => ({
  id: r.id,
  code: r.code,
  percent: r.percent,
  active: Boolean(r.is_active),
  expiresAt: r.expires_at
    ? new Date(`${r.expires_at}+07:00`).toISOString()
    : null,
  usedCount: Number(r.used_count),
  createdAt: r.created_at,
});

async function findItem(id) {
  const [rows] = await db.query(`${SELECT_DISCOUNTS} WHERE d.id = ?`, [id]);
  if (rows.length === 0) throw new HttpError(404, "Discount not found.");
  return toItem(rows[0]);
}

// "YYYY-MM-DD" jadi akhir hari itu, null berarti tanpa batas
const toExpiry = (value) => {
  if (value === null || value === "") return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00Z`);
    // Tolak tanggal yang tidak ada, misalnya 2027-02-30
    if (!Number.isNaN(d.getTime()) && d.toISOString().startsWith(value)) {
      return `${value} 23:59:59`;
    }
  }
  throw new HttpError(422, "Expiry date is not valid.");
};

const cleanFields = ({ percent, active, expiresAt }) => {
  if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
    throw new HttpError(422, "Discount must be a whole number from 1 to 100.");
  }
  if (typeof active !== "boolean") {
    throw new HttpError(422, "Active must be true or false.");
  }
  return {
    percent,
    is_active: active ? 1 : 0,
    expires_at: toExpiry(expiresAt),
  };
};

const router = Router();

router.get("/discounts", async (req, res) => {
  const [rows] = await db.query(
    `${SELECT_DISCOUNTS} ORDER BY d.created_at DESC, d.id DESC`,
  );
  res.json({ items: rows.map(toItem) });
});

router.post("/discounts", async (req, res) => {
  const body = req.body ?? {};
  const code =
    typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{3,20}$/.test(code)) {
    throw new HttpError(422, "Code must be 3 to 20 letters or numbers.");
  }
  const fields = cleanFields(body);

  let insertId;
  try {
    const [result] = await db.query("INSERT INTO discount_codes SET ?", [
      { code, ...fields },
    ]);
    insertId = result.insertId;
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "This code already exists.");
    }
    throw err;
  }
  res.status(201).json(await findItem(insertId));
});

// Kode tidak bisa diubah dan tidak ada hapus, cukup dinonaktifkan
router.put("/discounts/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new HttpError(404, "Discount not found.");
  }
  const fields = cleanFields(req.body ?? {});
  await db.query("UPDATE discount_codes SET ? WHERE id = ?", [fields, id]);
  res.json(await findItem(id));
});

export default router;
