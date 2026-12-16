import "dotenv/config";
import mysql from "mysql2/promise";

const [a, b] = process.argv.slice(2);
if (!a || !b) {
  console.error(
    "Pakai: node scripts/schema-diff.mjs <database_a> <database_b>",
  );
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  allowPublicKeyRetrieval: true,
});

// Ringkasan struktur: per tabel, daftar baris teks (kolom, indeks, FK, CHECK)
const describe = async (schema) => {
  const out = {};
  const add = (table, line) => (out[table] ??= []).push(line);

  const [cols] = await conn.query(
    `SELECT TABLE_NAME t, COLUMN_NAME c, COLUMN_TYPE ty, IS_NULLABLE n,
            COLUMN_DEFAULT d, EXTRA e
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, ORDINAL_POSITION`,
    [schema],
  );
  for (const r of cols) {
    add(r.t, `kolom ${r.c} ${r.ty} null=${r.n} default=${r.d ?? "~"} ${r.e}`);
  }

  const [idx] = await conn.query(
    `SELECT TABLE_NAME t, INDEX_NAME i, SEQ_IN_INDEX s, COLUMN_NAME c, NON_UNIQUE u
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX`,
    [schema],
  );
  for (const r of idx) {
    add(r.t, `indeks ${r.i} #${r.s} ${r.c} unik=${r.u === 0}`);
  }

  const [fks] = await conn.query(
    `SELECT TABLE_NAME t, CONSTRAINT_NAME n, DELETE_RULE d, UPDATE_RULE u,
            REFERENCED_TABLE_NAME r
     FROM information_schema.REFERENTIAL_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = ? ORDER BY TABLE_NAME, CONSTRAINT_NAME`,
    [schema],
  );
  for (const r of fks) {
    add(r.t, `fk ${r.n} -> ${r.r} hapus=${r.d} ubah=${r.u}`);
  }

  const [chk] = await conn.query(
    `SELECT tc.TABLE_NAME t, cc.CONSTRAINT_NAME n, cc.CHECK_CLAUSE c
     FROM information_schema.CHECK_CONSTRAINTS cc
     JOIN information_schema.TABLE_CONSTRAINTS tc
       ON tc.CONSTRAINT_SCHEMA = cc.CONSTRAINT_SCHEMA
      AND tc.CONSTRAINT_NAME = cc.CONSTRAINT_NAME
     WHERE cc.CONSTRAINT_SCHEMA = ? AND tc.CONSTRAINT_TYPE = 'CHECK'
     ORDER BY tc.TABLE_NAME, cc.CONSTRAINT_NAME`,
    [schema],
  );
  for (const r of chk) add(r.t, `check ${r.n} ${r.c}`);

  delete out.schema_migrations;
  return out;
};

const A = await describe(a);
const B = await describe(b);

let diffs = 0;
for (const table of new Set([...Object.keys(A), ...Object.keys(B)])) {
  const x = A[table] ?? [];
  const y = B[table] ?? [];
  if (x.join("\n") === y.join("\n")) continue;

  diffs += 1;
  console.log(`\nBERBEDA: ${table}`);
  if (!A[table]) console.log(`  tabel hanya ada di ${b}`);
  else if (!B[table]) console.log(`  tabel hanya ada di ${a}`);
  else {
    const sx = new Set(x);
    const sy = new Set(y);
    for (const line of x)
      if (!sy.has(line)) console.log(`  hanya di ${a}: ${line}`);
    for (const line of y)
      if (!sx.has(line)) console.log(`  hanya di ${b}: ${line}`);
    if ([...sx].every((l) => sy.has(l)) && sx.size === sy.size) {
      console.log("  isinya sama, tapi urutannya berbeda");
    }
  }
}

console.log(
  diffs === 0
    ? `\nSkema ${a} dan ${b} sama (kolom, indeks, foreign key, CHECK).`
    : `\n${diffs} tabel berbeda.`,
);
await conn.end();
