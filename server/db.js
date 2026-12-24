const { Pool: PgPool, types: pgTypes } = require("pg");
require("dotenv").config();

// Parse PostgreSQL types cleanly into JS values:
// 1700 = NUMERIC/DECIMAL -> float, 20 = INT8/BIGSERIAL -> int, 1082 = DATE -> "YYYY-MM-DD"
pgTypes.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));
pgTypes.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));
pgTypes.setTypeParser(1082, (val) => val);

const supabaseUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || "";
if (!supabaseUrl) {
  throw new Error("DATABASE_URL / SUPABASE_DB_URL wajib diisi untuk koneksi Supabase PostgreSQL.");
}

const isServerless = Boolean(process.env.VERCEL);
// On Vercel serverless, switch Supabase Session Pooler (:5432) to Transaction Pooler (:6543)
// to avoid MaxClientsInSessionMode connection limits during parallel bursts.
const effectivePgUrl =
  isServerless && /pooler\.supabase\.com:5432\//i.test(supabaseUrl)
    ? supabaseUrl.replace(/:5432\//i, ":6543/")
    : supabaseUrl;

const pgPool = new PgPool({
  connectionString: effectivePgUrl,
  ssl: { rejectUnauthorized: false },
  max: isServerless ? 2 : 12,
  min: isServerless ? 0 : 2,
  idleTimeoutMillis: isServerless ? 10000 : 60000,
  keepAlive: true,
  connectionTimeoutMillis: 10000,
});

function convertQuestionMarksToPg(sql) {
  let out = "";
  let idx = 0;
  let inSingle = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== "\\") {
      inSingle = !inSingle;
      out += ch;
    } else if (ch === "?" && !inSingle) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function wrapPgExecutor(client) {
  return {
    async query(rawSql, params = []) {
      let pgSql = convertQuestionMarksToPg(String(rawSql || "").trim());
      const isInsert = /^\s*INSERT\s+INTO\b/i.test(pgSql);
      const hasConflict = /\bON\s+CONFLICT\b/i.test(pgSql);

      if (isInsert && !hasConflict && !/\bRETURNING\b/i.test(pgSql)) {
        pgSql = `${pgSql.replace(/;\s*$/, "")} RETURNING id`;
      }

      const res = await client.query(pgSql, params);
      if (isInsert) {
        const insertId = res.rows?.[0]?.id ?? null;
        return [{ insertId, affectedRows: res.rowCount }, res.fields];
      }
      if (/^\s*(UPDATE|DELETE)\b/i.test(pgSql)) {
        return [{ affectedRows: res.rowCount }, res.fields];
      }
      return [res.rows, res.fields];
    },
  };
}

const rootExecutor = wrapPgExecutor(pgPool);

module.exports = {
  query: rootExecutor.query,
  async getConnection() {
    const client = await pgPool.connect();
    const exec = wrapPgExecutor(client);
    return {
      query: exec.query,
      async beginTransaction() {
        await client.query("BEGIN");
      },
      async commit() {
        await client.query("COMMIT");
      },
      async rollback() {
        await client.query("ROLLBACK");
      },
      release() {
        client.release();
      },
    };
  },
};
