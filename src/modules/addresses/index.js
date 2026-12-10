import { Router } from "express";
import { db } from "../db.js";
import { requireAuth } from "../auth/index.js";
import { resolveDistrict } from "../regions/index.js";

const MAX_ADDRESSES = 10;
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/;

const toAddress = (row) => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  street: row.street,
  // Alamat lama (sebelum ada kecamatan) belum punya district / districtId
  district: row.district ?? "",
  districtId: row.district_id ?? null,
  city: row.city,
  province: row.province,
  postal: row.postal,
  isDefault: Boolean(row.is_default),
});

const listFor = async (conn, userId) => {
  const [rows] = await conn.query(
    `SELECT id, name, phone, street, district, district_id,
            city, province, postal, is_default
     FROM addresses
     WHERE user_id = ?
     ORDER BY id`,
    [userId],
  );
  return rows.map(toAddress);
};

// Jaga agar selalu ada satu alamat default selama user punya alamat
const ensureDefault = async (conn, userId) => {
  const [rows] = await conn.query(
    "SELECT id, is_default FROM addresses WHERE user_id = ? ORDER BY id",
    [userId],
  );
  if (rows.length > 0 && !rows.some((r) => r.is_default)) {
    await conn.query("UPDATE addresses SET is_default = 1 WHERE id = ?", [
      rows[0].id,
    ]);
  }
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

const text = (v) => (typeof v === "string" ? v.trim() : "");

const validate = (body) => {
  const b = body ?? {};
  const data = {
    name: text(b.name),
    phone: text(b.phone),
    street: text(b.street),
    postal: text(b.postal),
    isDefault: b.isDefault === true,
  };

  if (data.name.length < 3 || data.name.length > 100)
    return { error: "Enter the receiver name." };
  if (
    data.phone.length > 20 ||
    !PHONE_RE.test(data.phone.replace(/[\s-]/g, ""))
  )
    return { error: "Enter a valid mobile number, e.g. 0812 3456 7890." };
  if (data.street.length < 10 || data.street.length > 255)
    return { error: "Enter the full address (street, number, RT/RW)." };

  // Nama provinsi, kota/kabupaten, dan kecamatan ditentukan SERVER dari id
  // kecamatan, jadi kiriman nama dari browser tidak dipercaya.
  const region = resolveDistrict(text(b.districtId));
  if (!region) return { error: "Select the province, city and district." };

  if (!/^\d{5}$/.test(data.postal))
    return { error: "Postal code must be 5 digits." };

  return {
    data: {
      ...data,
      districtId: region.district.id,
      district: region.district.name,
      city: region.regency.name,
      province: region.province.name,
    },
  };
};

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id >= 1 ? id : null;
};

const NOT_FOUND = { message: "Address not found." };

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  res.json(await listFor(db, req.user.id));
});

router.post("/", async (req, res) => {
  const { error, data } = validate(req.body);
  if (error) return res.status(400).json({ message: error });

  const userId = req.user.id;

  const [[{ total }]] = await db.query(
    "SELECT COUNT(*) AS total FROM addresses WHERE user_id = ?",
    [userId],
  );
  if (total >= MAX_ADDRESSES) {
    return res
      .status(400)
      .json({ message: `You can save up to ${MAX_ADDRESSES} addresses.` });
  }

  const list = await withTransaction(async (conn) => {
    if (data.isDefault) {
      await conn.query(
        "UPDATE addresses SET is_default = 0 WHERE user_id = ?",
        [userId],
      );
    }
    await conn.query(
      `INSERT INTO addresses
         (user_id, name, phone, street, district, district_id,
          city, province, postal, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        data.name,
        data.phone,
        data.street,
        data.district,
        data.districtId,
        data.city,
        data.province,
        data.postal,
        data.isDefault ? 1 : 0,
      ],
    );
    await ensureDefault(conn, userId);
    return listFor(conn, userId);
  });

  res.status(201).json(list);
});

router.put("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid address ID." });

  const { error, data } = validate(req.body);
  if (error) return res.status(400).json({ message: error });

  const userId = req.user.id;

  const list = await withTransaction(async (conn) => {
    const [found] = await conn.query(
      "SELECT id FROM addresses WHERE id = ? AND user_id = ? FOR UPDATE",
      [id, userId],
    );
    if (found.length === 0) return null;

    if (data.isDefault) {
      await conn.query(
        "UPDATE addresses SET is_default = 0 WHERE user_id = ?",
        [userId],
      );
    }
    await conn.query(
      `UPDATE addresses
       SET name = ?, phone = ?, street = ?, district = ?, district_id = ?,
           city = ?, province = ?, postal = ?, is_default = ?
       WHERE id = ? AND user_id = ?`,
      [
        data.name,
        data.phone,
        data.street,
        data.district,
        data.districtId,
        data.city,
        data.province,
        data.postal,
        data.isDefault ? 1 : 0,
        id,
        userId,
      ],
    );
    await ensureDefault(conn, userId);
    return listFor(conn, userId);
  });

  if (!list) return res.status(404).json(NOT_FOUND);
  res.json(list);
});

router.put("/:id/default", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid address ID." });

  const userId = req.user.id;

  const list = await withTransaction(async (conn) => {
    const [found] = await conn.query(
      "SELECT id FROM addresses WHERE id = ? AND user_id = ? FOR UPDATE",
      [id, userId],
    );
    if (found.length === 0) return null;

    await conn.query("UPDATE addresses SET is_default = 0 WHERE user_id = ?", [
      userId,
    ]);
    await conn.query(
      "UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?",
      [id, userId],
    );
    return listFor(conn, userId);
  });

  if (!list) return res.status(404).json(NOT_FOUND);
  res.json(list);
});

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid address ID." });

  const userId = req.user.id;

  const list = await withTransaction(async (conn) => {
    const [result] = await conn.query(
      "DELETE FROM addresses WHERE id = ? AND user_id = ?",
      [id, userId],
    );
    if (result.affectedRows === 0) return null;

    await ensureDefault(conn, userId);
    return listFor(conn, userId);
  });

  if (!list) return res.status(404).json(NOT_FOUND);
  res.json(list);
});

export default router;