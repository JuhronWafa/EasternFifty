import { Router } from "express";
import { readFileSync } from "node:fs";

// Dibuat oleh: node scripts/build-regions.mjs
const data = JSON.parse(
  readFileSync(new URL("./data/regions.json", import.meta.url), "utf8"),
);

// Indeks dibuat sekali saat server menyala
const provinceList = [];
const regenciesByProvince = new Map();
const districtsByRegency = new Map();
const lookup = new Map(); // id kecamatan -> { province, regency, district }

for (const p of data) {
  provinceList.push({ id: p.id, name: p.name });
  regenciesByProvince.set(
    p.id,
    p.regencies.map((r) => ({ id: r.id, name: r.name })),
  );
  for (const r of p.regencies) {
    districtsByRegency.set(r.id, r.districts);
    for (const d of r.districts) {
      lookup.set(d.id, {
        province: { id: p.id, name: p.name },
        regency: { id: r.id, name: r.name },
        district: { id: d.id, name: d.name, postalCodes: d.postalCodes },
      });
    }
  }
}

// Dipakai endpoint alamat dan pesanan: kembalikan nama resmi dari id kecamatan
export const resolveDistrict = (districtId) =>
  typeof districtId === "string" ? (lookup.get(districtId) ?? null) : null;

const PROVINCE_RE = /^\d{2}$/;
const REGENCY_RE = /^\d{2}\.\d{2}$/;

const router = Router();

// Data statis: boleh disimpan browser selama sehari
router.use((req, res, next) => {
  res.set("Cache-Control", "public, max-age=86400");
  next();
});

router.get("/provinces", (req, res) => {
  res.json(provinceList);
});

router.get("/provinces/:id/regencies", (req, res) => {
  if (!PROVINCE_RE.test(req.params.id)) {
    return res.status(400).json({ message: "ID provinsi tidak valid" });
  }
  const list = regenciesByProvince.get(req.params.id);
  if (!list) return res.status(404).json({ message: "Provinsi tidak ditemukan" });
  res.json(list);
});

router.get("/regencies/:id/districts", (req, res) => {
  if (!REGENCY_RE.test(req.params.id)) {
    return res.status(400).json({ message: "ID kota/kabupaten tidak valid" });
  }
  const list = districtsByRegency.get(req.params.id);
  if (!list) {
    return res.status(404).json({ message: "Kota/kabupaten tidak ditemukan" });
  }
  res.json(list);
});

export default router;