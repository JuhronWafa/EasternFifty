import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { db } from "./db.js";
import productsRouter from "./product/index.js";
import cookieParser from "cookie-parser";
import authRouter from "./auth/index.js";
import addressesRouter from "./addresses/index.js";
import regionsRouter from "./regions/index.js";
import ordersRouter from "./orders/index.js";
import discountsRouter from "./discounts/index.js";
import cartRouter from "./cart/index.js";
import resetRouter from "./auth/reset.js";
import googleRouter from "./auth/google.js";
import { startExpiryJob } from "./stock/index.js";
import adminRouter from "./admin/index.js";
import storeRouter from "./store/index.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "10kb" }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

app.get("/health", async (req, res) => {
  const [rows] = await db.query("SELECT 1 AS ok");
  res.json({ status: "ok", database: rows[0].ok === 1 });
});

app.use("/products", productsRouter);
app.use("/auth", authRouter);
app.use("/auth", resetRouter);
app.use("/auth", googleRouter);
app.use("/addresses", addressesRouter);
app.use("/regions", regionsRouter);
app.use("/orders", ordersRouter);
app.use("/discounts", discountsRouter);
app.use("/cart", cartRouter);
app.use("/admin", adminRouter);
app.use("/store", storeRouter);

app.use((req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan" });
});

app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: "Terjadi kesalahan server" });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Server jalan di http://localhost:${port}`);
  startExpiryJob();
});
