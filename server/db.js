const mysql = require("mysql2/promise");
const { Pool: PgPool, types: pgTypes } = require("pg");
require("dotenv").config();

// Parse PostgreSQL types to match mysql2 behavior:
// 1700 = NUMERIC/DECIMAL -> float, 20 = INT8/BIGSERIAL -> int, 1082 = DATE -> "YYYY-MM-DD"
pgTypes.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));
pgTypes.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));
pgTypes.setTypeParser(1082, (val) => val);

const supabaseUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || "";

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

function replaceDateFormat(sql) {
  const re = /DATE_FORMAT\s*\(/gi;
  let result = "";
  let lastIndex = 0;
  let match;

  while ((match = re.exec(sql)) !== null) {
    result += sql.slice(lastIndex, match.index);
    let i = match.index + match[0].length;
    let depth = 1;
    let commaIndex = -1;
    let inSingle = false;

    while (i < sql.length && depth > 0) {
      const ch = sql[i];
      if (ch === "'" && sql[i - 1] !== "\\") {
        inSingle = !inSingle;
      } else if (!inSingle) {
        if (ch === "(") depth += 1;
        else if (ch === ")") depth -= 1;
        else if (ch === "," && depth === 1 && commaIndex === -1) commaIndex = i;
      }
      i += 1;
    }

    if (depth === 0 && commaIndex !== -1) {
      const expr = sql.slice(match.index + match[0].length, commaIndex).trim();
      const fmt = sql.slice(commaIndex + 1, i - 1).trim();
      const pgFmt = fmt
        .replace(/%Y/g, "YYYY")
        .replace(/%m/g, "MM")
        .replace(/%d/g, "DD");
      result += `TO_CHAR(${expr}, ${pgFmt})`;
      lastIndex = i;
      re.lastIndex = i;
    } else {
      result += match[0];
      lastIndex = match.index + match[0].length;
    }
  }

  result += sql.slice(lastIndex);
  return result;
}

function translateMysqlToPostgres(rawSql) {
  let sql = String(rawSql || "").trim();

  // DDL managed by supabase-schema.sql
  if (/^\s*CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(user_settings|ai_pending_assignments|ai_assignment_logs)\b/i.test(sql)) {
    return { noop: true, sql: "SELECT 1" };
  }

  // Boolean integer compatibility
  sql = sql.replace(/\bis_active\s*=\s*1\b/gi, "is_active = TRUE");
  sql = sql.replace(/\bauto_debit\s*=\s*1\b/gi, "auto_debit = TRUE");

  // Date helpers
  sql = sql.replace(
    /YEAR\(([^)]+)\)\s*=\s*YEAR\(CURRENT_DATE\(\)\)\s*AND\s*MONTH\(([^)]+)\)\s*=\s*MONTH\(CURRENT_DATE\(\)\)/gi,
    "DATE_TRUNC('month', $1) = DATE_TRUNC('month', CURRENT_DATE)",
  );
  sql = replaceDateFormat(sql);
  sql = sql.replace(/DATE_SUB\(CURDATE\(\),\s*INTERVAL\s*\?\s*DAY\)/gi, "(CURRENT_DATE - ($?::int * INTERVAL '1 day'))");
  sql = sql.replace(/DATE_SUB\(NOW\(\),\s*INTERVAL\s+(\d+)\s+DAY\)/gi, "(NOW() - INTERVAL '$1 days')");
  sql = sql.replace(/\bCURDATE\(\)/gi, "CURRENT_DATE");

  // Upserts for user_settings
  sql = sql.replace(
    /INSERT INTO user_settings \(user_id\)\s*VALUES \(\?\)\s*ON DUPLICATE KEY UPDATE user_id = user_id/gi,
    "INSERT INTO user_settings (user_id) VALUES (?) ON CONFLICT (user_id) DO NOTHING",
  );
  sql = sql.replace(
    /ON DUPLICATE KEY UPDATE\s+monthly_budget\s*=\s*VALUES\(monthly_budget\)/gi,
    "ON CONFLICT (user_id) DO UPDATE SET monthly_budget = EXCLUDED.monthly_budget",
  );
  sql = sql.replace(
    /ON DUPLICATE KEY UPDATE\s+annual_investment_target\s*=\s*VALUES\(annual_investment_target\)/gi,
    "ON CONFLICT (user_id) DO UPDATE SET annual_investment_target = EXCLUDED.annual_investment_target",
  );
  sql = sql.replace(
    /ON DUPLICATE KEY UPDATE\s+language\s*=\s*VALUES\(language\)/gi,
    "ON CONFLICT (user_id) DO UPDATE SET language = EXCLUDED.language",
  );

  // Clean up ($?::int ...) marker before positional conversion
  sql = sql.replace(/\$\?/g, "?");
  sql = convertQuestionMarksToPg(sql);

  const isInsert = /^\s*INSERT\s+INTO\b/i.test(sql);
  const hasConflict = /\bON\s+CONFLICT\b/i.test(sql);
  if (isInsert && !hasConflict && !/\bRETURNING\b/i.test(sql)) {
    sql = `${sql.replace(/;\s*$/, "")} RETURNING id`;
  }

  return { noop: false, sql, isInsert };
}

function wrapPgExecutor(client) {
  return {
    async query(sql, params = []) {
      const { noop, sql: pgSql, isInsert } = translateMysqlToPostgres(sql);
      if (noop) return [[], []];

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

let dbExport;

if (supabaseUrl) {
  const isServerless = Boolean(process.env.VERCEL);
  // On Vercel serverless, automatically switch Supabase Session Pooler (:5432)
  // to Transaction Pooler (:6543) to avoid MaxClientsInSessionMode 500 errors.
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

  const rootExecutor = wrapPgExecutor(pgPool);

  dbExport = {
    isPostgres: true,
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
} else {
  const mysqlPool = mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: parseInt(process.env.DB_PORT, 10) || 3308,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
  mysqlPool.isPostgres = false;
  dbExport = mysqlPool;
}

module.exports = dbExport;
