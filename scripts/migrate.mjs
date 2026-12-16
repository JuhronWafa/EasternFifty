import "dotenv/config";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "db",
  "migrations",
);

const args = new Set(process.argv.slice(2));
const markOnly = args.has("--mark-applied");
const confirmed = args.has("--yes");

const database = process.env.DB_NAME;
if (!database) {
  console.error("DB_NAME belum diisi.");
  process.exit(1);
}

// Pengaman: database selain *_test wajib dikonfirmasi
if (!database.endsWith("_test") && !confirmed) {
  console.error(
    `Target: "${database}" (bukan database _test).\n` +
      "Tambahkan --yes kalau memang mau menjalankannya di sini.",
  );
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database,
  multipleStatements: true,
  allowPublicKeyRetrieval: true,
});

console.log(`Database: ${database}${markOnly ? " (hanya menandai)" : ""}`);

await conn.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(100) NOT NULL PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

const [doneRows] = await conn.query(
  "SELECT name, checksum FROM schema_migrations",
);
const done = new Map(doneRows.map((r) => [r.name, r.checksum]));

const files = (await readdir(DIR))
  .filter((f) => /^\d+_.+\.sql$/.test(f))
  .sort();

let count = 0;
for (const file of files) {
  const sql = await readFile(path.join(DIR, file), "utf8");
  // Akhir baris dinormalkan supaya checksum sama di Windows dan Linux
  const checksum = createHash("sha256")
    .update(sql.replace(/\r\n/g, "\n"))
    .digest("hex");

  if (done.has(file)) {
    if (done.get(file) !== checksum) {
      console.warn(`Peringatan: ${file} berubah sejak dijalankan.`);
    }
    continue;
  }

  if (markOnly) {
    await conn.query(
      "INSERT INTO schema_migrations (name, checksum) VALUES (?, ?)",
      [file, checksum],
    );
    console.log(`Ditandai sudah jalan: ${file}`);
    count += 1;
    continue;
  }

  console.log(`Menjalankan ${file} ...`);
  try {
    await conn.query(sql);
  } catch (err) {
    console.error(`GAGAL di ${file}: ${err.message}`);
    console.error(
      "File ini tidak dicatat. Perubahan struktur MySQL tidak bisa dibatalkan otomatis, " +
        "jadi periksa databasenya sebelum mengulang.",
    );
    await conn.end();
    process.exit(1);
  }
  await conn.query(
    "INSERT INTO schema_migrations (name, checksum) VALUES (?, ?)",
    [file, checksum],
  );
  count += 1;
}

console.log(
  count === 0 ? "Tidak ada migrasi baru." : `Selesai: ${count} file.`,
);
await conn.end();
