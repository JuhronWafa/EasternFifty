// Membuat src/modules/regions/data/regions.json dari data cahyadsn (MIT).
// Jalankan: node scripts/build-regions.mjs
// Sumber:
//   https://github.com/cahyadsn/wilayah          (db/wilayah.sql)
//   https://github.com/cahyadsn/wilayah_kodepos  (db/wilayah_kodepos.sql)

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCES = {
  wilayah:
    "https://raw.githubusercontent.com/cahyadsn/wilayah/master/db/wilayah.sql",
  kodepos:
    "https://raw.githubusercontent.com/cahyadsn/wilayah_kodepos/main/db/wilayah_kodepos.sql",
};

const OUT_DIR = path.join("src", "modules", "regions", "data");
const OUT_FILE = path.join(OUT_DIR, "regions.json");

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gagal mengunduh ${url} (${res.status})`);
  return res.text();
}

// Baris data berbentuk: ('35.06.19', 'Kandangan'),
const ROW_RE = /^\(\s*'([^']+)'\s*,\s*'((?:[^'\\]|\\.|'')*)'\s*\)\s*[,;]?\s*$/;

function parseRows(sql) {
  const rows = [];
  for (const line of sql.split(/\r?\n/)) {
    const m = ROW_RE.exec(line.trim());
    if (m) rows.push([m[1], m[2].replace(/''/g, "'").replace(/\\'/g, "'")]);
  }
  return rows;
}

const [wilayahSql, kodeposSql] = await Promise.all([
  download(SOURCES.wilayah),
  download(SOURCES.kodepos),
]);

const wilayah = parseRows(wilayahSql);
const kodepos = parseRows(kodeposSql);
console.log(`Baris wilayah : ${wilayah.length}`);
console.log(`Baris kodepos : ${kodepos.length}`);

// Kode pos per kecamatan: hitung kemunculan di desa-desanya
// kode desa "35.06.19.2001" -> kecamatan "35.06.19"
const postalByDistrict = new Map();
for (const [code, postal] of kodepos) {
  if (!/^\d{5}$/.test(postal)) continue;
  const parts = code.split(".");
  if (parts.length !== 4) continue;
  const districtId = parts.slice(0, 3).join(".");
  const counts = postalByDistrict.get(districtId) ?? new Map();
  counts.set(postal, (counts.get(postal) ?? 0) + 1);
  postalByDistrict.set(districtId, counts);
}

const postalFor = (districtId) => {
  const counts = postalByDistrict.get(districtId);
  if (!counts) return [];
  // Yang paling banyak dipakai desa di kecamatan itu muncul pertama
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([postal]) => postal);
};

// Susun hierarki
const provinces = new Map();
const regencies = new Map();
const districts = new Map();

for (const [code, name] of wilayah) {
  const level = code.split(".").length;
  if (level === 1) provinces.set(code, { id: code, name, regencies: [] });
  else if (level === 2) regencies.set(code, { id: code, name, districts: [] });
  else if (level === 3)
    districts.set(code, { id: code, name, postalCodes: postalFor(code) });
}

for (const [code, d] of districts) {
  const r = regencies.get(code.split(".").slice(0, 2).join("."));
  if (r) r.districts.push(d);
}
for (const [code, r] of regencies) {
  const p = provinces.get(code.split(".")[0]);
  if (p) p.regencies.push(r);
}

const byName = (a, b) => a.name.localeCompare(b.name, "id");
const data = [...provinces.values()].sort(byName).map((p) => ({
  id: p.id,
  name: p.name,
  regencies: p.regencies.sort(byName).map((r) => ({
    id: r.id,
    name: r.name,
    districts: r.districts.sort(byName),
  })),
}));

const nProv = data.length;
const nReg = data.reduce((s, p) => s + p.regencies.length, 0);
const nDis = data.reduce(
  (s, p) => s + p.regencies.reduce((t, r) => t + r.districts.length, 0),
  0,
);
const noPostal = data.reduce(
  (s, p) =>
    s +
    p.regencies.reduce(
      (t, r) => t + r.districts.filter((d) => d.postalCodes.length === 0).length,
      0,
    ),
  0,
);
const multiPostal = data.reduce(
  (s, p) =>
    s +
    p.regencies.reduce(
      (t, r) => t + r.districts.filter((d) => d.postalCodes.length > 1).length,
      0,
    ),
  0,
);

console.log(`Provinsi        : ${nProv}`);
console.log(`Kota/Kabupaten  : ${nReg}`);
console.log(`Kecamatan       : ${nDis}`);
console.log(`  tanpa kode pos: ${noPostal}`);
console.log(`  >1 kode pos   : ${multiPostal}`);

await mkdir(OUT_DIR, { recursive: true });
await writeFile(OUT_FILE, JSON.stringify(data));
console.log(`Tersimpan: ${OUT_FILE}`);