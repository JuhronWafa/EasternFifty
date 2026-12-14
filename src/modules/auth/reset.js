import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { createHash, randomBytes } from "node:crypto";
import { db } from "../db.js";
import { sendMail } from "../mail/index.js";

const BCRYPT_COST = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_MINUTES = 60;
const COOLDOWN_SECONDS = 60;

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

const router = Router();

// Minta tautan reset. Jawabannya SELALU sama, ada atau tidaknya emailnya.
router.post("/forgot-password", limiter, async (req, res) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";

  if (!EMAIL_RE.test(email) || email.length > 255) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }

  const reply = {
    message:
      "If that email is registered, we've sent a link to reset your password.",
  };

  const [rows] = await db.query(
    "SELECT id, name FROM users WHERE email = ? AND is_active = 1",
    [email],
  );
  const user = rows[0];
  if (!user) return res.json(reply);

  // Jeda per akun: cegah spam email ke satu orang
  const [recent] = await db.query(
    `SELECT id FROM password_resets
     WHERE user_id = ? AND created_at > NOW() - INTERVAL ? SECOND`,
    [user.id, COOLDOWN_SECONDS],
  );
  if (recent.length > 0) return res.json(reply);

  const token = randomBytes(32).toString("hex");

  // Batalkan tautan lama, lalu simpan yang baru
  await db.query(
    "UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL",
    [user.id],
  );
  await db.query(
    `INSERT INTO password_resets (user_id, token_hash, expires_at)
     VALUES (?, ?, NOW() + INTERVAL ? MINUTE)`,
    [user.id, hashToken(token), TOKEN_MINUTES],
  );

  const link = `${process.env.APP_URL || "http://localhost:5173"}/reset-password?token=${token}`;

  // Kegagalan kirim email tidak boleh membocorkan apa pun ke pengguna
  try {
    await sendMail({
      to: email,
      subject: "Reset your Eastern Fifty password",
      text: `Hi ${user.name},\n\nUse this link to set a new password (valid for ${TOKEN_MINUTES} minutes):\n${link}\n\nIf you didn't ask for this, you can ignore this email.`,
      html: `<p>Hi ${user.name.replace(/[<>&]/g, "")},</p><p>Use this link to set a new password (valid for ${TOKEN_MINUTES} minutes):</p><p><a href="${link}">Reset password</a></p><p>If you didn't ask for this, you can ignore this email.</p>`,
    });
  } catch (err) {
    console.error("Failed to send reset email:", err);
  }

  res.json(reply);
});

// Atur password baru dengan token dari email
router.post("/reset-password", limiter, async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (password.length < 8 || password.length > 72) {
    return res
      .status(400)
      .json({ message: "Password must be 8 to 72 characters." });
  }

  const INVALID = "This reset link is invalid or has expired.";
  if (!/^[0-9a-f]{64}$/.test(token)) {
    return res.status(400).json({ message: INVALID });
  }

  const hash = await bcrypt.hash(password, BCRYPT_COST);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
       FOR UPDATE`,
      [hashToken(token)],
    );
    const reset = rows[0];
    if (!reset) {
      await conn.rollback();
      return res.status(400).json({ message: INVALID });
    }

    await conn.query(
      "UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ?",
      [hash, reset.user_id],
    );
    // Semua tautan reset milik akun ini hangus
    await conn.query(
      "UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL",
      [reset.user_id],
    );

    await conn.commit();
    res.json({
      message: "Your password has been updated. You can sign in now.",
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

export default router;
