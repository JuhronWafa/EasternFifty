import { Router } from "express";
import { db } from "../db.js";
import { HttpError, getLowStockLimit } from "./helpers.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/;

const invalid = (message) => {
  throw new HttpError(422, message);
};
const text = (v) => (typeof v === "string" ? v.trim() : "");
const isObject = (v) => v !== null && typeof v === "object";

async function readSettings() {
  const [rows] = await db.query(
    "SELECT setting_key, setting_value FROM settings",
  );
  const values = Object.fromEntries(
    rows.map((r) => [r.setting_key, r.setting_value]),
  );
  return {
    store: {
      name: values.store_name ?? "",
      supportEmail: values.support_email ?? "",
      whatsappNumber: values.whatsapp_number ?? "",
      address: values.address ?? "",
    },
    operations: { lowStockLimit: await getLowStockLimit() },
  };
}

const storeEntries = (store) => {
  const name = text(store.name);
  const email = text(store.supportEmail);
  const whatsapp = text(store.whatsappNumber).replace(/[\s-]/g, "");
  const address = text(store.address);

  if (name.length < 2 || name.length > 100) {
    invalid("Store name must be 2 to 100 characters.");
  }
  if (!EMAIL_RE.test(email) || email.length > 255) {
    invalid("Support email is not valid.");
  }
  if (!PHONE_RE.test(whatsapp)) invalid("WhatsApp number is not valid.");
  if (typeof store.address !== "string" || address.length > 500) {
    invalid("Address must be text of at most 500 characters.");
  }

  return [
    ["store_name", name],
    ["support_email", email],
    ["whatsapp_number", whatsapp],
    ["address", address],
  ];
};

const router = Router();

router.get("/settings", async (req, res) => {
  res.json(await readSettings());
});

router.put("/settings", async (req, res) => {
  const { store, operations } = req.body ?? {};
  if (store === undefined && operations === undefined) {
    throw new HttpError(400, "Nothing to update.");
  }

  const entries = [];
  if (store !== undefined) {
    if (!isObject(store)) invalid("Store information is not valid.");
    entries.push(...storeEntries(store));
  }
  if (operations !== undefined) {
    const limit = operations?.lowStockLimit;
    if (!Number.isInteger(limit) || limit < 0 || limit > 100) {
      invalid("Low stock limit must be a whole number from 0 to 100.");
    }
    entries.push(["low_stock_limit", String(limit)]);
  }

  // Satu pernyataan, jadi semua tersimpan atau tidak sama sekali
  await db.query(
    `INSERT INTO settings (setting_key, setting_value) VALUES ?
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [entries],
  );
  res.json(await readSettings());
});

export default router;