import { Router } from "express";
import { db } from "../db.js";

const router = Router();

// info toko yang boleh dilihat siapa saja
router.get("/", async (req, res) => {
  const [rows] = await db.query(
    "SELECT setting_value FROM settings WHERE setting_key = 'whatsapp_number'",
  );
  // wa.me butuh format 62..., tanpa "+" dan tanpa 0 di depan
  const whatsappNumber = (rows[0]?.setting_value ?? "")
    .replace(/\D/g, "")
    .replace(/^0/, "62");
  res.json({ whatsappNumber });
});

export default router;
