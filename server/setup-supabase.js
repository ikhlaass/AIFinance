const fs = require("fs");
const path = require("path");
const { Pool: PgPool } = require("pg");
require("dotenv").config();

async function setupSupabase() {
  const pgUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!pgUrl) {
    console.error(
      "DATABASE_URL / SUPABASE_DB_URL belum diisi di server/.env.\n" +
        "Ambil Connection String (URI) dari Supabase Dashboard -> Connect, lalu masukkan ke server/.env.",
    );
    process.exit(1);
  }

  const schemaPath = path.join(__dirname, "supabase-schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");

  const pgPool = new PgPool({
    connectionString: pgUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    console.log("Menghubungkan ke Supabase PostgreSQL...");
    await pgPool.query("SELECT 1");
    console.log("Terhubung! Menjalankan supabase-schema.sql...");
    await pgPool.query(schemaSql);
    console.log("Skema tabel Supabase berhasil dibuat.");

    const { rows } = await pgPool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    console.log(
      "Tabel tersedia:",
      rows.map((r) => r.table_name).join(", "),
    );
  } finally {
    await pgPool.end();
  }
}

setupSupabase().catch((err) => {
  console.error("Setup Supabase gagal:", err.message);
  process.exit(1);
});
