import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import { rateLimit } from "express-rate-limit";
import { randomBytes } from "node:crypto";
import { db } from "../db.js";
import { startSession } from "./index.js";

const OAUTH_COOKIE = "ef_oauth";
const COOKIE_PATH = "/auth/google";

const appUrl = () => process.env.APP_URL || "http://localhost:5173";
const configured = () =>
  Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REDIRECT_URI,
  );
const makeClient = () =>
  new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI,
  );

// Hanya jalur di situs sendiri yang boleh jadi tujuan setelah login
const safePath = (p) =>
  typeof p === "string" && /^\/(?!\/)[\w\-./?=&%]*$/.test(p) ? p : "/account";

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const router = Router();

// Langkah 1: kirim pembeli ke halaman login Google
router.get("/google", limiter, (req, res) => {
  if (!configured()) {
    return res.redirect(`${appUrl()}/login?error=google_unavailable`);
  }

  const state = randomBytes(24).toString("hex");
  res.cookie(
    OAUTH_COOKIE,
    JSON.stringify({ state, from: safePath(req.query.from) }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: COOKIE_PATH,
      maxAge: 10 * 60 * 1000,
    },
  );

  res.redirect(
    makeClient().generateAuthUrl({
      scope: ["openid", "email", "profile"],
      state,
      prompt: "select_account",
    }),
  );
});

// Langkah 2: Google mengembalikan pembeli ke sini
router.get("/google/callback", limiter, async (req, res) => {
  const fail = (code) => res.redirect(`${appUrl()}/login?error=${code}`);

  let saved = null;
  try {
    saved = JSON.parse(req.cookies?.[OAUTH_COOKIE]);
  } catch {
    saved = null;
  }
  res.clearCookie(OAUTH_COOKIE, { path: COOKIE_PATH });

  if (!configured()) return fail("google_unavailable");
  if (!saved || req.query.state !== saved.state) return fail("google_failed");
  if (req.query.error || typeof req.query.code !== "string") {
    return fail("google_cancelled");
  }

  try {
    const client = makeClient();
    const { tokens } = await client.getToken(req.query.code);
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const profile = ticket.getPayload();

    if (!profile?.sub || !profile.email || profile.email_verified !== true) {
      return fail("google_unverified");
    }
    const email = profile.email.trim().toLowerCase();

    // 1. Sudah pernah masuk dengan Google
    let [rows] = await db.query(
      "SELECT id, is_active, session_version FROM users WHERE google_id = ?",
      [profile.sub],
    );
    let user = rows[0];

    // 2. Email sudah terdaftar tapi belum tersambung ke Google.
    // Toko tidak pernah memverifikasi email akun ini, jadi password lamanya
    // dihapus dan semua sesi lama dihanguskan: siapa pun yang membuat akun itu
    // lebih dulu kehilangan aksesnya. Pemilik email asli masuk lewat Google.
    if (!user) {
      [rows] = await db.query(
        "SELECT id, is_active, google_id, session_version FROM users WHERE email = ?",
        [email],
      );
      user = rows[0];
      if (user) {
        if (!user.is_active || user.google_id) return fail("google_failed");
        await db.query(
          `UPDATE users
           SET google_id = ?, password_hash = NULL,
               session_version = session_version + 1
           WHERE id = ?`,
          [profile.sub, user.id],
        );
        user.session_version += 1;
      }
    }

    // 3. Belum ada: buat akun baru tanpa password
    if (!user) {
      const name = (profile.name || email.split("@")[0]).trim().slice(0, 100);
      const [result] = await db.query(
        "INSERT INTO users (name, email, google_id) VALUES (?, ?, ?)",
        [name, email, profile.sub],
      );
      user = { id: result.insertId, is_active: 1, session_version: 0 };
    }

    if (!user.is_active) return fail("google_failed");

    startSession(res, user.id, user.session_version);
    res.redirect(`${appUrl()}${saved.from}`);
  } catch (err) {
    console.error("Google login failed:", err);
    fail("google_failed");
  }
});

export default router;
