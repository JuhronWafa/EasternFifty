import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { db } from "../db.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET belum diisi di file .env");
}

const COOKIE_NAME = "ef_token";
const SESSION_DAYS = 7;
const BCRYPT_COST = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/;

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

// Hash palsu: supaya waktu respons login tetap mirip walau email tidak ada
const DUMMY_HASH = bcrypt.hashSync("dummy-password", BCRYPT_COST);

export const toUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone ?? "",
  role: row.role,
  since: row.created_at,
});

export const startSession = (res, userId, version = 0) => {
  const token = jwt.sign({ sub: userId, sv: version }, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: `${SESSION_DAYS}d`,
  });
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
};

// Dipakai route yang butuh login (alamat, pesanan, dan seterusnya)
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ message: "Not signed in." });
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ message: "Session expired." });
  }

  const [rows] = await db.query(
    "SELECT id, name, email, phone, role, created_at, session_version FROM users WHERE id = ? AND is_active = 1",
    [payload.sub],
  );
  if (rows.length === 0 || (payload.sv ?? 0) !== rows[0].session_version) {
    return res.status(401).json({ message: "Not signed in." });
  }

  req.user = toUser(rows[0]);
  next();
}

// Seperti requireAuth, tapi tamu (tanpa login atau sesi tidak valid) tetap boleh lewat
export async function optionalAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next();

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return next();
  }

  const [rows] = await db.query(
    "SELECT id, name, email, phone, role, created_at, session_version FROM users WHERE id = ? AND is_active = 1",
    [payload.sub],
  );
  if (rows.length > 0 && (payload.sv ?? 0) === rows[0].session_version) {
    req.user = toUser(rows[0]);
  }

  next();
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

const router = Router();

router.post("/register", authLimiter, async (req, res) => {
  const { name, email, password } = req.body ?? {};

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return res.status(400).json({ message: "Invalid data." });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (cleanName.length < 3 || cleanName.length > 100) {
    return res.status(400).json({ message: "Enter your full name." });
  }
  if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 255) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (password.length < 8 || password.length > 72) {
    return res
      .status(400)
      .json({ message: "Password must be 8 to 72 characters." });
  }

  const [existing] = await db.query("SELECT id FROM users WHERE email = ?", [
    cleanEmail,
  ]);
  if (existing.length > 0) {
    return res
      .status(409)
      .json({ message: "An account with this email already exists." });
  }

  const hash = await bcrypt.hash(password, BCRYPT_COST);

  let insertId;
  try {
    const [result] = await db.query(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [cleanName, cleanEmail, hash],
    );
    insertId = result.insertId;
  } catch (err) {
    // Dua pendaftaran bersamaan dengan email yang sama
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "An account with this email already exists." });
    }
    throw err;
  }

  const [rows] = await db.query(
    "SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?",
    [insertId],
  );

  startSession(res, insertId);
  res.status(201).json(toUser(rows[0]));
});

router.post("/login", authLimiter, async (req, res) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Invalid data." });
  }

  const [rows] = await db.query(
    "SELECT id, name, email, phone, role, created_at, password_hash, is_active, session_version FROM users WHERE email = ?",
    [email.trim().toLowerCase()],
  );

  const row = rows[0];
  const match = await bcrypt.compare(
    password.slice(0, 72),
    row?.password_hash || DUMMY_HASH,
  );

  if (!row || !row.password_hash || !match || !row.is_active) {
    return res.status(401).json({ message: "Incorrect email or password." });
  }

  startSession(res, row.id, row.session_version);
  res.json(toUser(row));
});

router.post("/logout", (req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions);
  res.sendStatus(204);
});

router.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

router.put("/me", requireAuth, async (req, res) => {
  const { name, email, phone } = req.body ?? {};

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof phone !== "string"
  ) {
    return res.status(400).json({ message: "Invalid data." });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();

  if (cleanName.length < 3 || cleanName.length > 100) {
    return res.status(400).json({ message: "Enter your full name." });
  }
  if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 255) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (
    cleanPhone.length > 20 ||
    !PHONE_RE.test(cleanPhone.replace(/[\s-]/g, ""))
  ) {
    return res.status(400).json({
      message: "Enter a valid mobile number, e.g. 0812 3456 7890.",
    });
  }

  const [taken] = await db.query(
    "SELECT id FROM users WHERE email = ? AND id <> ?",
    [cleanEmail, req.user.id],
  );
  if (taken.length > 0) {
    return res
      .status(409)
      .json({ message: "An account with this email already exists." });
  }

  try {
    await db.query(
      "UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?",
      [cleanName, cleanEmail, cleanPhone, req.user.id],
    );
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "An account with this email already exists." });
    }
    throw err;
  }

  const [rows] = await db.query(
    "SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?",
    [req.user.id],
  );
  res.json(toUser(rows[0]));
});

export default router;
