import { db } from "./db.js";

const [rows] = await db.query(
  "SELECT CURRENT_USER() AS user, DATABASE() AS db, " +
  "(SELECT COUNT(*) FROM products) AS products, " +
  "(SELECT COUNT(*) FROM categories) AS categories"
);
console.log(rows[0]);
await db.end();
