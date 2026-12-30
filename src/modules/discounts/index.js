import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { db } from "../db.js";

// Cari kode diskon yang masih berlaku. Dipakai juga oleh modul pesanan.
export async function findDiscount(conn, code) {
  if (typeof code !== "string") return null;
  const clean = code.trim().toUpperCase();
  if (!clean || clean.length > 50) return null;

  const [rows] = await conn.query(
    `SELECT code, percent
     FROM discount_codes
     WHERE code = ?
       AND is_active = 1
       AND (expires_at IS NULL OR expires_at >= UTC_TIMESTAMP() + INTERVAL 7 HOUR)`,
    [clean],
  );
  return rows[0]
    ? { code: rows[0].code, percent: Number(rows[0].percent) }
    : null;
}

// Batas ketat supaya kode tidak bisa ditebak dengan mencoba berkali-kali
const validateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

const router = Router();

router.post("/validate", validateLimiter, async (req, res) => {
  const found = await findDiscount(db, req.body?.code);
  if (!found) {
    return res.status(404).json({ message: "This code isn't valid." });
  }
  res.json(found);
});

export default router;
