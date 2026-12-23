const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { body, param, validationResult } = require("express-validator");
const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config();
const YahooFinance = require("yahoo-finance2").default;
const yahooFinance = new YahooFinance({
  suppressNotices: ["yahooSurvey"],
});

const db = require("./db");

const app = express();
const port = process.env.PORT || 5000;

const USD_TO_IDR_RATE = Number(process.env.USD_TO_IDR_RATE) || 15800;
const MARKET_QUOTE_TTL_MS = Number(process.env.MARKET_QUOTE_TTL_MS) || 120000;
const marketQuoteCache = new Map();
const CURATED_TICKER_SUGGESTIONS = [
  { symbol: "XAUUSD=X", name: "Gold Spot (XAU/USD)", exchange: "Forex" },
  { symbol: "GC=F", name: "Gold Futures", exchange: "COMEX" },
  { symbol: "BTC-USD", name: "Bitcoin", exchange: "Crypto" },
  { symbol: "ETH-USD", name: "Ethereum", exchange: "Crypto" },
  { symbol: "BBCA.JK", name: "Bank Central Asia", exchange: "IDX" },
  { symbol: "TLKM.JK", name: "Telkom Indonesia", exchange: "IDX" },
  { symbol: "BMRI.JK", name: "Bank Mandiri", exchange: "IDX" },
  { symbol: "AAPL", name: "Apple Inc.", exchange: "NASDAQ" },
  { symbol: "NVDA", name: "NVIDIA Corp.", exchange: "NASDAQ" },
];

const toIso = (value) => new Date(value).toISOString();
const toDateOnly = (value) => {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

function parseReportPeriod(period, startDate, endDate) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  let start;
  let end;
  let label;

  if (period === "custom" && startDate && endDate) {
    start = new Date(`${startDate}T00:00:00`);
    end = new Date(`${endDate}T00:00:00`);
    label = "Custom";
  } else if (period === "last-3-months") {
    start = new Date(currentYear, currentMonth - 2, 1);
    end = now;
    label = "3 Bulan Terakhir";
  } else if (period === "this-year") {
    start = new Date(currentYear, 0, 1);
    end = now;
    label = "Tahun Ini";
  } else {
    start = new Date(currentYear, currentMonth, 1);
    end = now;
    label = "Bulan Ini";
  }

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    const fallbackStart = new Date(currentYear, currentMonth, 1);
    return {
      periodKey: "this-month",
      label: "Bulan Ini",
      startDate: toDateOnly(fallbackStart),
      endDate: toDateOnly(now),
    };
  }

  if (start > end) {
    [start, end] = [end, start];
  }

  return {
    periodKey: period || "this-month",
    label,
    startDate: toDateOnly(start),
    endDate: toDateOnly(end),
  };
}

function addMonthsToDate(dateValue, months) {
  const date = new Date(`${toDateOnly(dateValue)}T00:00:00`);
  date.setMonth(date.getMonth() + Number(months || 0));
  return toDateOnly(date);
}

function calculateDebtSnapshot(
  principal,
  dpAmount,
  annualInterestRate,
  interestType,
  tenorMonths,
  elapsedMonths,
) {
  const principalValue = Math.max(0, (Number(principal) || 0) - (Number(dpAmount) || 0));
  const rate = Number(annualInterestRate) || 0;
  const tenorValue = Math.max(0, Number(tenorMonths) || 0);
  const elapsedValue = Math.max(0, Number(elapsedMonths) || 0);
  const monthlyRate = rate > 0 ? rate / 12 / 100 : 0;

  let monthlyPayment = 0;
  let totalInterest = 0;
  let totalAmount = principalValue;

  if (tenorValue > 0) {
    if (interestType === 'annuity') {
      monthlyPayment = monthlyRate > 0 
        ? principalValue * (monthlyRate / (1 - Math.pow(1 + monthlyRate, -tenorValue)))
        : principalValue / tenorValue;
      totalAmount = monthlyPayment * tenorValue;
    } else if (interestType === 'flat' || interestType === 'fixed') {
      const totalFlatInterest = principalValue * monthlyRate * tenorValue;
      monthlyPayment = (principalValue + totalFlatInterest) / tenorValue;
      totalAmount = principalValue + totalFlatInterest;
    } else if (interestType === 'effective') {
      // Simplification for first month's payment
      monthlyPayment = (principalValue / tenorValue) + (principalValue * monthlyRate);
      totalAmount = monthlyPayment * tenorValue; // roughly
    } else {
      monthlyPayment = principalValue / tenorValue;
      totalAmount = principalValue;
    }
  } else {
    // If tenor is 0, there is no monthly payment, it's just a lump sum debt.
    monthlyPayment = 0;
    totalAmount = principalValue;
  }

  const paidMonths = tenorValue > 0 ? Math.min(elapsedValue, tenorValue) : elapsedValue;
  
  // Calculate paid amount based on elapsed months IF it wasn't manually paid. 
  // Wait, for new debts elapsed is usually 0, so rawPaidAmount = 0.
  const rawPaidAmount = monthlyPayment * paidMonths;
  const paidAmount = roundMoney(Math.min(totalAmount, rawPaidAmount));
  const remainingAmount = roundMoney(Math.max(0, totalAmount - paidAmount));

  return {
    monthlyPayment: roundMoney(monthlyPayment),
    paidMonths,
    paidAmount,
    remainingAmount,
    status: remainingAmount <= 0 ? "paid" : "active",
  };
}

function normalizeDebtRow(row) {
  return {
    id: row.id,
    name: row.name,
    lenderName: row.lender_name || null,
    type: row.type,
    status: row.status,
    principal: Number(row.principal) || 0,
    dpAmount: Number(row.dp_amount) || 0,
    monthly: Number(row.monthly_payment) || 0,
    paid: Number(row.paid_amount) || 0,
    remaining: Number(row.remaining_amount) || 0,
    interestRate: Number(row.annual_interest_rate) || 0,
    interestType: row.interest_type || 'fixed',
    tenorMonths: Number(row.tenor_months) || 0,
    startDate: row.start_date ? toDateOnly(row.start_date) : null,
    dueDateDay: row.due_date_day || null,
    walletId: row.wallet_id || null,
    walletName: row.wallet_name || null,
    autoDebit: !!row.auto_debit,
    notes: row.notes || "",
    elapsedMonths: Number(row.elapsed_months) || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getMarketQuoteInIdr(ticker, options = {}) {
  const { forceRefresh = false } = options;
  const normalizedTicker = String(ticker || "")
    .trim()
    .toUpperCase();
  if (!normalizedTicker) {
    throw new Error("Ticker kosong");
  }

  const now = Date.now();
  const cached = marketQuoteCache.get(normalizedTicker);
  const isFresh = cached && now - cached.fetchedAtEpochMs < MARKET_QUOTE_TTL_MS;

  if (!forceRefresh && isFresh) {
    return {
      unitPriceIdr: cached.unitPriceIdr,
      priceSource: "cache",
      priceUpdatedAt: toIso(cached.fetchedAtEpochMs),
      cacheAgeMs: now - cached.fetchedAtEpochMs,
    };
  }

  try {
    const quote = await yahooFinance.quote(normalizedTicker);
    const marketPrice = Number(quote?.regularMarketPrice ?? quote?.price);

    if (!Number.isFinite(marketPrice) || marketPrice <= 0) {
      throw new Error(`Harga market invalid untuk ${normalizedTicker}`);
    }

    const unitPriceIdr = normalizedTicker.endsWith(".JK")
      ? marketPrice
      : marketPrice * USD_TO_IDR_RATE;

    marketQuoteCache.set(normalizedTicker, {
      unitPriceIdr,
      fetchedAtEpochMs: now,
    });

    return {
      unitPriceIdr,
      priceSource: "live",
      priceUpdatedAt: toIso(now),
      cacheAgeMs: 0,
    };
  } catch (err) {
    if (cached) {
      return {
        unitPriceIdr: cached.unitPriceIdr,
        priceSource: "stale-cache",
        priceUpdatedAt: toIso(cached.fetchedAtEpochMs),
        cacheAgeMs: now - cached.fetchedAtEpochMs,
      };
    }
    throw err;
  }
}

app.set("trust proxy", 1);
app.use(cors());
app.use(express.json({ limit: "10mb" })); // Prevent DoS via large payloads

app.get("/", (req, res) => {
  res.json({
    service: "AIFinance API",
    status: "ok",
    database: db.isPostgres ? "supabase-postgres" : "local-mysql",
  });
});

app.get("/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ ok: true, database: db.isPostgres ? "postgres" : "mysql" });
  } catch (err) {
    res.status(503).json({ ok: false, error: err.message });
  }
});

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 120,
  // Read traffic can be bursty on dashboard; write routes are protected by strictLimiter.
  skip: (req) => req.method === "GET" || req.method === "OPTIONS",
  message: { error: "Terlalu banyak request, coba lagi nanti" },
  standardHeaders: true,
  legacyHeaders: false,
});

const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // stricter limit for sensitive operations
  message: { error: "Terlalu banyak request, coba lagi nanti" },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter); // Apply default rate limit to all routes

// Validation middleware to handle validation results
const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    console.error("Validation Error: ", errors.array());
    return res.status(400).json({
      error: "Validasi input gagal",
      details: errors.array().map((e) => ({ field: e.param, message: e.msg })),
    });
  }
  next();
};

// User authentication is hardcoded to user_id = 1 for now

function handleApiError(req, res, err, message = "Database error") {
  console.error(`[${req.method} ${req.path}]`, err);
  return res.status(500).json({ error: message });
}

async function ensureUserSettingsTable() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS user_settings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      monthly_budget DECIMAL(15,2) NOT NULL DEFAULT 0,
      annual_investment_target DECIMAL(15,2) NOT NULL DEFAULT 0,
      language VARCHAR(10) NOT NULL DEFAULT 'id',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
}

async function ensureAiPendingTable() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ai_pending_assignments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      payload JSON NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ai_pending_user_created_at (user_id, created_at)
    )
  `);
}

function normalizeWalletText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function scoreByRecentUsage(usageCount) {
  const capped = Math.max(0, Math.min(5, Number(usageCount) || 0));
  return (capped / 5) * 0.2;
}

async function getWalletCandidates(userId, payload) {
  const amount = Number(payload?.amount || 0);
  const type = payload?.type === "income" ? "income" : "expense";
  const walletHint = normalizeWalletText(payload?.wallet_name);
  const description = normalizeWalletText(payload?.description);
  const category = String(payload?.category || "").trim();

  const [walletRows] = await db.query(
    `SELECT id, name, balance FROM wallets WHERE user_id = ? AND is_active = 1`,
    [userId],
  );

  if (!walletRows.length) return [];

  const [recentRows] = await db.query(
    `SELECT wallet_id, COUNT(*) as cnt
       FROM transactions
      WHERE user_id = ?
        AND category = ?
      GROUP BY wallet_id`,
    [userId, category],
  );
  const recentMap = new Map(
    recentRows.map((r) => [Number(r.wallet_id), Number(r.cnt)]),
  );

  const candidates = walletRows.map((wallet) => {
    const nameNorm = normalizeWalletText(wallet.name);
    let score = 0.1;
    let reason = "base";

    if (walletHint && nameNorm === walletHint) {
      score += 0.7;
      reason = "exact_wallet_name_match";
    } else if (
      walletHint &&
      (nameNorm.includes(walletHint) || walletHint.includes(nameNorm))
    ) {
      score += 0.5;
      reason = "partial_wallet_name_match";
    }

    if (description && nameNorm && description.includes(nameNorm)) {
      score += 0.45;
      reason =
        reason === "base"
          ? "wallet_mentioned_in_description"
          : `${reason}+wallet_mentioned_in_description`;
    }

    score += scoreByRecentUsage(recentMap.get(Number(wallet.id)));

    if (type === "expense" && Number(wallet.balance) >= amount && amount > 0) {
      score += 0.15;
      reason =
        reason === "base"
          ? "sufficient_balance"
          : `${reason}+sufficient_balance`;
    }

    if (type === "income") {
      score += 0.05;
    }

    return {
      id: Number(wallet.id),
      name: wallet.name,
      balance: Number(wallet.balance) || 0,
      confidence: Math.min(0.99, Number(score.toFixed(2))),
      reason,
    };
  });

  return candidates.sort((a, b) => b.confidence - a.confidence);
}

async function generateWithGeminiFast(genAI, parts, jsonMode = false) {
  const baseConfig = {
    temperature: 0.1,
    maxOutputTokens: 500,
  };
  if (jsonMode) {
    baseConfig.responseMimeType = "application/json";
  }

  try {
    const fastModel = genAI.getGenerativeModel({
      model: "gemini-flash-lite-latest",
      generationConfig: baseConfig,
    });
    const result = await fastModel.generateContent(parts);
    return result.response.text();
  } catch (err) {
    console.warn("[Gemini] gemini-flash-lite-latest fallback ke gemini-3.5-flash:", err.message);
    const fallbackModel = genAI.getGenerativeModel({
      model: "gemini-3.5-flash",
      generationConfig: baseConfig,
    });
    const result = await fallbackModel.generateContent(parts);
    return result.response.text();
  }
}

async function chooseWalletByLlm(payload, candidates) {
  const key = String(process.env.GEMINI_API_KEY || "").trim();
  if (!key || !candidates.length) return null;

  const genAI = new GoogleGenerativeAI(key);

  const prompt = [
    "Pilih SATU dompet terbaik untuk transaksi ini dari daftar kandidat.",
    "Jawab JSON murni tanpa markdown dengan format:",
    '{"walletId": number|null, "confidence": number, "reason": "short reason"}',
    "Jika tidak yakin pilih null untuk walletId.",
    `payload: ${JSON.stringify(payload)}`,
    `candidates: ${JSON.stringify(candidates.map((c) => ({ id: c.id, name: c.name, balance: c.balance, confidence: c.confidence })))}`,
  ].join("\n");

  try {
    const rawText = await generateWithGeminiFast(genAI, [prompt], true);
    const raw = String(rawText || "")
      .replace(/```json|```/g, "")
      .trim();
    const parsed = JSON.parse(raw);
    const walletId = Number(parsed?.walletId || 0) || null;

    if (!walletId) return null;
    const chosen = candidates.find((c) => c.id === walletId);
    if (!chosen) return null;

    return {
      walletId,
      confidence: Math.max(
        0,
        Math.min(0.99, Number(parsed?.confidence || chosen.confidence || 0)),
      ),
      reason: String(parsed?.reason || "llm_selected").slice(0, 200),
    };
  } catch (err) {
    console.warn("[ai/assign-wallet] LLM fallback gagal:", err.message);
    return null;
  }
}

function normalizeTransactionPayload(payload) {
  const type = payload?.type === "income" ? "income" : "expense";
  const amount = Number(payload?.amount || 0);
  const category = String(payload?.category || "Lainnya").trim() || "Lainnya";
  const description = String(payload?.description || "").trim();
  const dateCandidate = String(payload?.date || "").trim();
  const isDateValid = /^\d{4}-\d{2}-\d{2}$/.test(dateCandidate);
  const transactionDate = isDateValid
    ? dateCandidate
    : new Date().toISOString().slice(0, 10);
  const walletName = String(payload?.wallet_name || "").trim();

  return {
    type,
    amount,
    category,
    description,
    date: transactionDate,
    wallet_name: walletName,
  };
}

async function applyTransactionToWallet(userId, walletId, payload) {
  const normalized = normalizeTransactionPayload(payload);
  if (!normalized.amount || normalized.amount <= 0) {
    throw new Error("amount tidak valid");
  }

  const [result] = await db.query(
    `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      walletId,
      normalized.type,
      normalized.amount,
      normalized.category,
      normalized.description,
      normalized.date,
    ],
  );

  await db.query(
    normalized.type === "expense"
      ? "UPDATE wallets SET balance = balance - ? WHERE id = ?"
      : "UPDATE wallets SET balance = balance + ? WHERE id = ?",
    [normalized.amount, walletId],
  );

  return result.insertId;
}

async function ensureAiAssignmentLogsTable() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ai_assignment_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      transaction_id INT,
      pending_assignment_id INT,
      method VARCHAR(50) NOT NULL,
      amount DECIMAL(15,2) NOT NULL,
      category VARCHAR(100),
      description TEXT,
      chosen_wallet_id INT,
      confidence DECIMAL(5,4) NOT NULL DEFAULT 0,
      reason VARCHAR(255),
      candidates JSON,
      source VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_ai_assignment_logs_user (user_id),
      INDEX idx_ai_assignment_logs_created_at (created_at),
      INDEX idx_ai_assignment_logs_method (method)
    )
  `);
}

async function logAssignmentDecision(logEntry) {
  await ensureAiAssignmentLogsTable();
  const {
    userId = 1,
    transactionId = null,
    pendingAssignmentId = null,
    method = "unknown",
    amount = 0,
    category = "",
    description = "",
    chosenWalletId = null,
    confidence = 0,
    reason = "",
    candidates = null,
    source = "api",
  } = logEntry;

  await db.query(
    `INSERT INTO ai_assignment_logs 
     (user_id, transaction_id, pending_assignment_id, method, amount, category, description, 
      chosen_wallet_id, confidence, reason, candidates, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      transactionId,
      pendingAssignmentId,
      method,
      amount,
      category,
      description,
      chosenWalletId,
      confidence,
      reason,
      candidates ? JSON.stringify(candidates) : null,
      source,
    ],
  );
}

// External endpoint to assign wallet for an AI-parsed transaction (used by webhooks or UI)
app.post(
  "/api/ai/assign-wallet",
  strictLimiter,
  body("payload").isObject().withMessage("payload harus object"),
  body("payload.amount")
    .isFloat({ gt: 0 })
    .withMessage("payload.amount wajib lebih dari 0"),
  body("payload.type")
    .isIn(["income", "expense"])
    .withMessage("payload.type harus income atau expense"),
  validateRequest,
  async (req, res) => {
    try {
      const userId = 1; // single-user mode for now
      const payload = normalizeTransactionPayload(req.body.payload || {});
      const chosenWalletId = Number(req.body.chosenWalletId || 0) || null;

      await ensureAiPendingTable();

      // If chosenWalletId provided, apply immediately
      if (chosenWalletId) {
        const transactionId = await applyTransactionToWallet(
          userId,
          chosenWalletId,
          payload,
        );
        await logAssignmentDecision({
          userId,
          transactionId,
          method: "manual_override",
          amount: payload.amount,
          category: payload.category,
          description: payload.description,
          chosenWalletId,
          confidence: 1.0,
          reason: "user_manual_choice",
          source: "api",
        });
        return res.json({
          success: true,
          assigned: true,
          method: "manual_override",
          walletId: chosenWalletId,
          transactionId,
        });
      }

      const candidates = await getWalletCandidates(userId, payload);

      // Deterministic path first
      if (candidates.length === 1) {
        const transactionId = await applyTransactionToWallet(
          userId,
          candidates[0].id,
          payload,
        );
        await logAssignmentDecision({
          userId,
          transactionId,
          method: "deterministic_single_wallet",
          amount: payload.amount,
          category: payload.category,
          description: payload.description,
          chosenWalletId: candidates[0].id,
          confidence: candidates[0].confidence,
          reason: candidates[0].reason,
          candidates: [candidates[0]],
          source: "api",
        });
        return res.json({
          success: true,
          assigned: true,
          method: "deterministic_single_wallet",
          walletId: candidates[0].id,
          confidence: candidates[0].confidence,
          transactionId,
          candidates,
        });
      }

      const top = candidates[0];
      if (top && top.confidence >= 0.8) {
        const transactionId = await applyTransactionToWallet(
          userId,
          top.id,
          payload,
        );
        await logAssignmentDecision({
          userId,
          transactionId,
          method: "deterministic_scored",
          amount: payload.amount,
          category: payload.category,
          description: payload.description,
          chosenWalletId: top.id,
          confidence: top.confidence,
          reason: top.reason,
          candidates: candidates.slice(0, 5),
          source: "api",
        });
        return res.json({
          success: true,
          assigned: true,
          method: "deterministic_scored",
          walletId: top.id,
          confidence: top.confidence,
          reason: top.reason,
          transactionId,
          candidates,
        });
      }

      // LLM fallback if deterministic confidence is not enough
      const llmPick = await chooseWalletByLlm(payload, candidates.slice(0, 5));
      if (llmPick && llmPick.confidence >= 0.75) {
        const transactionId = await applyTransactionToWallet(
          userId,
          llmPick.walletId,
          payload,
        );
        await logAssignmentDecision({
          userId,
          transactionId,
          method: "llm_fallback",
          amount: payload.amount,
          category: payload.category,
          description: payload.description,
          chosenWalletId: llmPick.walletId,
          confidence: llmPick.confidence,
          reason: llmPick.reason,
          candidates: candidates.slice(0, 5),
          source: "api",
        });
        return res.json({
          success: true,
          assigned: true,
          method: "llm_fallback",
          walletId: llmPick.walletId,
          confidence: llmPick.confidence,
          reason: llmPick.reason,
          transactionId,
          candidates,
        });
      }

      // If still uncertain, store pending assignment
      const pendingPayload = {
        ...payload,
        assignment: {
          method: "pending_review",
          candidates: candidates.slice(0, 5),
          llmPick,
        },
      };
      const [result] = await db.query(
        `INSERT INTO ai_pending_assignments (user_id, payload) VALUES (?, ?)`,
        [userId, JSON.stringify(pendingPayload)],
      );
      const pendingId = result.insertId;

      await logAssignmentDecision({
        userId,
        pendingAssignmentId: pendingId,
        method: "pending_review",
        amount: payload.amount,
        category: payload.category,
        description: payload.description,
        chosenWalletId: null,
        confidence: top?.confidence || 0,
        reason: "insufficient_confidence_for_automatic_assignment",
        candidates: candidates.slice(0, 5),
        source: "api",
      });

      return res.json({
        success: true,
        assigned: false,
        pendingId,
        method: "pending_review",
        candidates: candidates.slice(0, 5),
      });
    } catch (err) {
      return handleApiError(req, res, err, "Gagal assign dompet (AI)");
    }
  },
);

app.get("/api/ai/assignment-logs", async (req, res) => {
  try {
    const userId = 1;
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const offset = Math.max(0, Number(req.query.offset) || 0);

    await ensureAiAssignmentLogsTable();

    const [logs] = await db.query(
      `SELECT id, method, amount, category, description, chosen_wallet_id, confidence, reason, 
              candidates, source, created_at
       FROM ai_assignment_logs
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, limit, offset],
    );

    const [totalRows] = await db.query(
      `SELECT COUNT(*) as total FROM ai_assignment_logs WHERE user_id = ?`,
      [userId],
    );

    const total = totalRows[0]?.total || 0;

    res.json({
      success: true,
      logs: (logs || []).map((log) => ({
        id: log.id,
        method: log.method,
        amount: log.amount,
        category: log.category,
        description: log.description,
        chosenWalletId: log.chosen_wallet_id,
        confidence: Number(log.confidence),
        reason: log.reason,
        candidates: log.candidates ? JSON.parse(log.candidates) : [],
        source: log.source,
        createdAt: log.created_at,
      })),
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      },
    });
  } catch (err) {
    return handleApiError(req, res, err, "Gagal fetch assignment logs");
  }
});

async function getOrCreateUserSettings(userId = 1) {
  const [rows] = await db.query(
    `SELECT monthly_budget, annual_investment_target, language
     FROM user_settings WHERE user_id = ? LIMIT 1`,
    [userId],
  );
  if (rows.length > 0) return rows[0];

  await ensureUserSettingsTable();
  await db.query(
    `INSERT INTO user_settings (user_id) VALUES (?)
     ON DUPLICATE KEY UPDATE user_id = user_id`,
    [userId],
  );
  return {
    monthly_budget: 0,
    annual_investment_target: 0,
    language: "id",
  };
}

app.get("/api/settings/overview", async (req, res) => {
  try {
    const [[userRows], settings] = await Promise.all([
      db.query(`SELECT id, name, email FROM users WHERE id = 1 LIMIT 1`),
      getOrCreateUserSettings(1),
    ]);
    const user = userRows[0] || {
      id: 1,
      name: "User",
      email: "",
    };

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      preferences: {
        monthlyBudget: Number(settings.monthly_budget) || 0,
        annualTarget: Number(settings.annual_investment_target) || 0,
        language: settings.language || "id",
      },
    });
  } catch (err) {
    return handleApiError(req, res, err, "Gagal memuat pengaturan");
  }
});

app.post(
  "/api/settings/account",
  strictLimiter,
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Nama wajib diisi")
    .isLength({ max: 100 })
    .withMessage("Nama maksimal 100 karakter"),
  validateRequest,
  async (req, res) => {
    try {
      const name = String(req.body.name || "").trim();
      await db.query(`UPDATE users SET name = ? WHERE id = 1`, [name]);
      return res.json({ success: true });
    } catch (err) {
      return handleApiError(req, res, err, "Gagal menyimpan profil");
    }
  },
);

app.post(
  "/api/settings/budget",
  strictLimiter,
  body("monthlyBudget")
    .isFloat({ min: 0 })
    .withMessage("Budget bulanan tidak valid"),
  validateRequest,
  async (req, res) => {
    try {
      const monthlyBudget = Number(req.body.monthlyBudget || 0);
      await ensureUserSettingsTable();
      await db.query(
        `INSERT INTO user_settings (user_id, monthly_budget)
         VALUES (1, ?)
         ON DUPLICATE KEY UPDATE monthly_budget = VALUES(monthly_budget)`,
        [monthlyBudget],
      );
      return res.json({ success: true });
    } catch (err) {
      return handleApiError(req, res, err, "Gagal menyimpan budget");
    }
  },
);

app.post(
  "/api/settings/target",
  strictLimiter,
  body("annualTarget")
    .isFloat({ min: 0 })
    .withMessage("Target investasi tidak valid"),
  validateRequest,
  async (req, res) => {
    try {
      const annualTarget = Number(req.body.annualTarget || 0);
      await ensureUserSettingsTable();
      await db.query(
        `INSERT INTO user_settings (user_id, annual_investment_target)
         VALUES (1, ?)
         ON DUPLICATE KEY UPDATE annual_investment_target = VALUES(annual_investment_target)`,
        [annualTarget],
      );
      return res.json({ success: true });
    } catch (err) {
      return handleApiError(req, res, err, "Gagal menyimpan target");
    }
  },
);

app.post(
  "/api/settings/language",
  strictLimiter,
  body("language")
    .trim()
    .isIn(["id", "en"])
    .withMessage("Bahasa tidak didukung"),
  validateRequest,
  async (req, res) => {
    try {
      const language = String(req.body.language || "id").trim();
      await ensureUserSettingsTable();
      await db.query(
        `INSERT INTO user_settings (user_id, language)
         VALUES (1, ?)
         ON DUPLICATE KEY UPDATE language = VALUES(language)`,
        [language],
      );
      return res.json({ success: true });
    } catch (err) {
      return handleApiError(req, res, err, "Gagal menyimpan bahasa");
    }
  },
);



app.get("/api/dashboard/summary", async (req, res) => {
  try {
    const [
      [transactionCountResult],
      [incomeResult],
      [expenseResult],
      [walletResult],
      [debtResult],
      [assetRows],
    ] = await Promise.all([
      db.query(`SELECT COUNT(*) as total FROM transactions WHERE user_id = 1`),
      db.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
         WHERE user_id = 1 AND type = 'income' 
           AND YEAR(transaction_date) = YEAR(CURRENT_DATE()) 
           AND MONTH(transaction_date) = MONTH(CURRENT_DATE())`,
      ),
      db.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
         WHERE user_id = 1 AND type = 'expense' 
           AND YEAR(transaction_date) = YEAR(CURRENT_DATE()) 
           AND MONTH(transaction_date) = MONTH(CURRENT_DATE())`,
      ),
      db.query(
        `SELECT COALESCE(SUM(balance), 0) as total FROM wallets WHERE user_id = 1 AND is_active = 1`,
      ),
      db.query(
        `SELECT COALESCE(SUM(remaining_amount), 0) as total FROM debts WHERE user_id = 1 AND status = 'active'`,
      ),
      db.query(
        `SELECT type, ticker, quantity, total_value, purchase_price FROM assets WHERE user_id = 1`,
      ),
    ]);

    const income = Number(incomeResult[0]?.total) || 0;
    const expense = Number(expenseResult[0]?.total) || 0;
    const cashBalance = Number(walletResult[0]?.total) || 0;
    const totalLiabilities = Number(debtResult[0]?.total) || 0;

    let totalAssetsVal = 0;
    let marketAssetsVal = 0;
    let staticAssetsVal = 0;
    let marketAssetsCount = 0;
    let staticAssetsCount = 0;

    const quoteValues = await Promise.all(
      assetRows.map(async (asset) => {
        if (asset.type === "market" && asset.ticker) {
          const qty = Number(asset.quantity) || 0;
          if (qty <= 0) return { kind: "skip", value: 0 };
          try {
            const { unitPriceIdr } = await getMarketQuoteInIdr(asset.ticker);
            return { kind: "market", value: unitPriceIdr * qty };
          } catch {
            return { kind: "market", value: Number(asset.purchase_price) * qty };
          }
        }
        const assetValue = Number(asset.total_value) || 0;
        if (assetValue <= 0) return { kind: "skip", value: 0 };
        return { kind: "static", value: assetValue };
      }),
    );

    for (const q of quoteValues) {
      if (q.kind === "market") {
        marketAssetsCount += 1;
        marketAssetsVal += q.value;
        totalAssetsVal += q.value;
      } else if (q.kind === "static") {
        staticAssetsCount += 1;
        staticAssetsVal += q.value;
        totalAssetsVal += q.value;
      }
    }

    const net_cash_flow = income - expense;
    const net_worth = cashBalance + totalAssetsVal - totalLiabilities;

    res.json({
      transactions_count: Number(transactionCountResult[0]?.total) || 0,
      income,
      expense,
      net_cash_flow,
      cash_balance: cashBalance,
      total_assets_val: totalAssetsVal,
      total_liabilities: totalLiabilities,
      market_assets_val: marketAssetsVal,
      static_assets_val: staticAssetsVal,
      market_assets_count: marketAssetsCount,
      static_assets_count: staticAssetsCount,
      net_worth,
    });
  } catch (err) {
    return handleApiError(req, res, err, "Gagal memuat ringkasan dashboard");
  }
});

// Endpoint Khusus AI Dashboard Insight
app.get("/api/dashboard/ai-insight", async (req, res) => {
  try {
    res.json({
      insight:
        "Bang, insight cepat: jaga pengeluaran terbesar, pertahankan kas yang cukup, dan hindari porsi aset pasar yang terlalu dominan.",
    });
  } catch (err) {
    console.error("[DEBUG ai-insight]", {
      msg: err?.message,
      line: err?.stack?.split("\n")[0],
    });
    return handleApiError(req, res, err, "Gagal merumuskan insight AI");
  }
});

app.get("/api/wallets", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, name, balance FROM wallets WHERE user_id = 1 AND is_active = true`,
    );
    res.json(rows);
  } catch (err) {
    return handleApiError(req, res, err, "Terjadi kesalahan pada server");
  }
});

app.post(
  "/api/wallets",
  strictLimiter,
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Nama dompet wajib diisi")
    .isLength({ max: 100 })
    .withMessage("Nama dompet maksimal 100 karakter"),
  body("balance")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Saldo harus angka positif"),
  validateRequest,
  async (req, res) => {
    try {
      const { name, balance = 0 } = req.body;

      // Gunakan 1 sebagai ganti 'true' untuk kompatibilitas MySQL TINYINT
      const [result] = await db.query(
        `INSERT INTO wallets (user_id, name, balance, is_active) VALUES (1, ?, ?, 1)`,
        [name, balance],
      );

      res.json({ success: true, id: result.insertId });
    } catch (err) {
      return handleApiError(req, res, err, "Gagal di Database");
    }
  },
);

app.post(
  "/api/wallets/:id/delete",
  strictLimiter,
  param("id").isInt({ min: 1 }).withMessage("ID dompet tidak valid"),
  validateRequest,
  async (req, res) => {
    try {
      const { id } = req.params;
      const walletId = parseInt(id);

      // Perintah DELETE permanen dari database
      const [result] = await db.query(
        `DELETE FROM wallets WHERE id = ? AND user_id = 1`,
        [walletId],
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "Dompet tidak ditemukan" });
      }

      res.json({ success: true });
    } catch (err) {
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    }
  },
);

app.get("/api/transactions", async (req, res) => {
  try {
    const {
      type,
      category,
      wallet_id,
      start_date,
      end_date,
      limit = 50,
    } = req.query;
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 500);
    let query = `SELECT t.id, t.wallet_id, t.type, t.amount, t.category, t.description, t.transaction_date as date, w.name as wallet_name 
                 FROM transactions t
                 LEFT JOIN wallets w ON t.wallet_id = w.id
                 WHERE t.user_id = 1`;
    const params = [];

    if (type) {
      query += ` AND t.type = ?`;
      params.push(type);
    }
    if (category) {
      query += ` AND t.category = ?`;
      params.push(category);
    }
    if (wallet_id) {
      query += ` AND t.wallet_id = ?`;
      params.push(wallet_id);
    }
    if (start_date && end_date) {
      query += ` AND t.transaction_date BETWEEN ? AND ?`;
      params.push(start_date, end_date);
    }

    query += ` ORDER BY t.transaction_date DESC, t.id DESC LIMIT ?`;
    params.push(safeLimit);

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    return handleApiError(req, res, err, "Terjadi kesalahan pada server");
  }
});

app.post(
  "/api/transactions",
  strictLimiter,
  body("type")
    .trim()
    .isIn(["income", "expense"])
    .withMessage("Type harus 'income' atau 'expense'"),
  body("amount")
    .isFloat({ min: 0.01 })
    .withMessage("Amount harus angka positif"),
  body("wallet_id")
    .isInt({ min: 1 })
    .withMessage("Wallet ID harus angka positif"),
  body("category")
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage("Category maksimal 50 karakter"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description maksimal 500 karakter"),
  body("transaction_date")
    .optional()
    .isISO8601()
    .withMessage("Format tanggal tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const {
        type,
        amount,
        category,
        description,
        wallet_id,
        transaction_date,
      } = req.body;
      const amountNum = Number(amount);
      const walletIdNum = Number(wallet_id);
      const finalCategory = String(category || "").trim() || "Lainnya";
      const finalDescription = String(description || "").trim();
      const finalDate = toDateOnly(transaction_date || new Date());

      await connection.beginTransaction();

      const [walletRows] = await connection.query(
        `SELECT id FROM wallets WHERE id = ? AND user_id = 1 LIMIT 1`,
        [walletIdNum],
      );
      if (walletRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Dompet tidak ditemukan" });
      }

      // Insert Transaction
      const [result] = await connection.query(
        `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date) 
         VALUES (1, ?, ?, ?, ?, ?, ?)`,
        [walletIdNum, type, amountNum, finalCategory, finalDescription, finalDate],
      );

      // Update Wallet Balance
      const balanceChange = type === "income" ? amountNum : -amountNum;
      await connection.query(
        `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
        [balanceChange, walletIdNum],
      );

      await connection.commit();

      res.json({ success: true, id: result.insertId });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Gagal menyimpan transaksi");
    } finally {
      connection.release();
    }
  },
);

app.post(
  "/api/transactions/import",
  strictLimiter,
  body("rows").isArray({ min: 1, max: 500 }).withMessage("Minimal 1 baris transaksi (maks 500)"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const { rows } = req.body;
      await connection.beginTransaction();

      const [walletRows] = await connection.query(
        `SELECT id, name FROM wallets WHERE user_id = 1 AND is_active = 1`,
      );
      if (walletRows.length === 0) {
        await connection.rollback();
        return res.status(400).json({ error: "Buat minimal 1 dompet terlebih dahulu sebelum impor." });
      }

      const defaultWallet = walletRows[0];
      let importedCount = 0;
      let skippedCount = 0;

      for (const item of rows) {
        const type = String(item?.type || "").toLowerCase().trim() === "income" ? "income" : "expense";
        const amount = Number(item?.amount || 0);
        if (!Number.isFinite(amount) || amount <= 0) {
          skippedCount += 1;
          continue;
        }

        const dateStr = toDateOnly(item?.date || new Date());
        const category = String(item?.category || "Lainnya").trim().slice(0, 50) || "Lainnya";
        const description = String(item?.description || "").trim().slice(0, 500);
        const walletName = String(item?.walletName || item?.wallet_name || "").trim().toLowerCase();

        const matchedWallet = walletName
          ? walletRows.find((w) => w.name.toLowerCase() === walletName || w.name.toLowerCase().includes(walletName))
          : null;
        const targetWalletId = matchedWallet ? matchedWallet.id : defaultWallet.id;

        await connection.query(
          `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date)
           VALUES (1, ?, ?, ?, ?, ?, ?)`,
          [targetWalletId, type, amount, category, description, dateStr],
        );

        const delta = type === "income" ? amount : -amount;
        await connection.query(
          `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
          [delta, targetWalletId],
        );
        importedCount += 1;
      }

      await connection.commit();
      return res.json({ success: true, importedCount, skippedCount });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Gagal mengimpor CSV transaksi");
    } finally {
      connection.release();
    }
  },
);

app.delete(
  "/api/transactions/:id",
  strictLimiter,
  param("id").isInt({ min: 1 }).withMessage("ID transaksi tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const { id } = req.params;
      const txId = Number(id);

      await connection.beginTransaction();

      // Get transaction details first for balance correction
      const [rows] = await connection.query(
        `SELECT type, amount, wallet_id, debt_id, asset_id, category FROM transactions WHERE id = ? AND user_id = 1`,
        [txId],
      );
      if (rows.length > 0) {
        const { type, amount, wallet_id, debt_id, asset_id, category } = rows[0];
        const balanceChange = type === "income" ? -amount : amount;

        // Revert Wallet Balance
        await connection.query(
          `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
          [balanceChange, wallet_id],
        );

        // Revert Asset value if deleting an asset withdrawal on custom asset
        if (asset_id && category === "Penjualan Aset" && type === "income") {
          await connection.query(
            `UPDATE assets SET total_value = total_value + ? WHERE id = ? AND user_id = 1 AND type = 'custom'`,
            [amount, asset_id],
          );
        }

        // Revert Debt jika transaksi ini terkait hutang/cicilan
        if (debt_id) {
          const [debtRows] = await connection.query(
            `SELECT id, paid_amount, remaining_amount, elapsed_months FROM debts WHERE id = ? AND user_id = 1`,
            [debt_id],
          );
          if (debtRows.length > 0) {
            const d = debtRows[0];
            const newPaid = Math.max(0, Number(d.paid_amount || 0) - Number(amount));
            const newRemaining = Number(d.remaining_amount || 0) + Number(amount);
            const newElapsed = Math.max(0, Number(d.elapsed_months || 0) - 1);
            await connection.query(
              `UPDATE debts SET paid_amount = ?, remaining_amount = ?, elapsed_months = ?, status = 'active' WHERE id = ?`,
              [newPaid, newRemaining, newElapsed, debt_id],
            );

            // Hapus rekaman log cicilan terakhir yang sesuai
            await connection.query(
              `DELETE FROM debt_installments WHERE debt_id = ? AND user_id = 1 AND amount = ? ORDER BY id DESC LIMIT 1`,
              [debt_id, amount],
            );
          }
        }

        // Delete Transaction
        await connection.query(
          `DELETE FROM transactions WHERE id = ? AND user_id = 1`,
          [txId],
        );
        await connection.commit();
        res.json({ success: true });
      } else {
        await connection.rollback();
        res.status(404).json({ error: "Transaction not found" });
      }
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

app.put(
  "/api/transactions/:id",
  strictLimiter,
  param("id").isInt({ min: 1 }).withMessage("ID transaksi tidak valid"),
  body("type")
    .trim()
    .isIn(["income", "expense"])
    .withMessage("Type harus 'income' atau 'expense'"),
  body("amount")
    .isFloat({ min: 0.01 })
    .withMessage("Amount harus angka positif"),
  body("wallet_id")
    .isInt({ min: 1 })
    .withMessage("Wallet ID harus angka positif"),
  body("category")
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage("Category maksimal 50 karakter"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description maksimal 500 karakter"),
  body("transaction_date")
    .optional()
    .isISO8601()
    .withMessage("Format tanggal tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const { id } = req.params;
      const {
        type,
        amount,
        category,
        description,
        wallet_id,
        transaction_date,
      } = req.body;
      const txId = Number(id);
      const walletIdNum = Number(wallet_id);
      const amountNum = Number(amount);

      await connection.beginTransaction();

      const [walletRows] = await connection.query(
        `SELECT id FROM wallets WHERE id = ? AND user_id = 1 LIMIT 1`,
        [walletIdNum],
      );
      if (walletRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Dompet tidak ditemukan" });
      }

      const [oldRows] = await connection.query(
        `SELECT type, amount, wallet_id, debt_id FROM transactions WHERE id = ? AND user_id = 1`,
        [txId],
      );
      if (oldRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Transaction not found" });
      }

      // Normalisasi saldo dompet sebelumnya
      const oldTx = oldRows[0];
      const revertChange =
        oldTx.type === "income" ? -oldTx.amount : oldTx.amount;
      await connection.query(
        `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
        [revertChange, oldTx.wallet_id],
      );

      // Setel beban saldo dompet yang baru
      const applyChange = type === "income" ? amountNum : -amountNum;
      await connection.query(
        `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
        [applyChange, walletIdNum],
      );

      // Sinkronisasi perubahan nominal cicilan hutang jika ada
      if (oldTx.debt_id && amountNum !== Number(oldTx.amount)) {
        const diff = amountNum - Number(oldTx.amount);
        const [debtRows] = await connection.query(
          `SELECT id, paid_amount, remaining_amount FROM debts WHERE id = ? AND user_id = 1`,
          [oldTx.debt_id],
        );
        if (debtRows.length > 0) {
          const d = debtRows[0];
          const newPaid = Math.max(0, Number(d.paid_amount || 0) + diff);
          const newRemaining = Math.max(0, Number(d.remaining_amount || 0) - diff);
          const newStatus = newRemaining <= 0 ? "paid" : "active";
          await connection.query(
            `UPDATE debts SET paid_amount = ?, remaining_amount = ?, status = ? WHERE id = ?`,
            [newPaid, newRemaining, newStatus, oldTx.debt_id],
          );
        }
      }

      // Simpan perubahan ke transaksi
      await connection.query(
        `UPDATE transactions SET wallet_id=?, type=?, amount=?, category=?, description=?, transaction_date=? WHERE id=?`,
        [
          walletIdNum,
          type,
          amountNum,
          category,
          description,
          transaction_date,
          txId,
        ],
      );

      await connection.commit();

      res.json({ success: true });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

app.get("/api/trends", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT DATE_FORMAT(raw_date, '%d/%m') as date, total
       FROM (
         SELECT transaction_date as raw_date, SUM(amount) as total
         FROM transactions
         WHERE user_id = 1 AND type = 'expense'
         GROUP BY transaction_date
         ORDER BY transaction_date DESC
         LIMIT 30
       ) recent
       ORDER BY raw_date ASC`,
    );
    res.json(rows);
  } catch (err) {
    return handleApiError(req, res, err, "Gagal memuat tren pengeluaran");
  }
});

app.get("/api/categories/:type", async (req, res) => {
  try {
    const { type } = req.params;
    if (type !== "income" && type !== "expense") {
      return res.status(400).json({ error: "Tipe kategori tidak valid" });
    }

    const recentDays = Math.min(
      180,
      Math.max(7, Number(req.query.recent_days) || 90),
    );
    const limit = Math.min(12, Math.max(3, Number(req.query.limit) || 6));

    const [rows] = await db.query(
      `SELECT category, SUM(amount) as total
       FROM transactions
       WHERE user_id = 1
         AND type = ?
         AND transaction_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY category
       ORDER BY total DESC
       LIMIT ?`,
      [type, recentDays, limit],
    );
    res.json(rows);
  } catch (err) {
    return handleApiError(req, res, err, "Terjadi kesalahan pada server");
  }
});

app.get("/api/reports/overview", async (req, res) => {
  try {
    const period = String(req.query.period || "this-month");
    const startDate = req.query.start_date;
    const endDate = req.query.end_date;
    const range = parseReportPeriod(period, startDate, endDate);

    const [
      [incomeRows],
      [expenseRows],
      [investmentRows],
      [walletRows],
      [liabilityRows],
      [assetRows],
      [trendTxRows],
      [trendInvestmentRows],
      [incomeCategoryRows],
      [expenseCategoryRows],
      [merchantRows],
    ] = await Promise.all([
      db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total
         FROM transactions
         WHERE user_id = 1 AND type = 'income' AND transaction_date BETWEEN ? AND ?`,
        [range.startDate, range.endDate],
      ),
      db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total
         FROM transactions
         WHERE user_id = 1 AND type = 'expense' AND transaction_date BETWEEN ? AND ?`,
        [range.startDate, range.endDate],
      ),
      db.query(
        `SELECT COALESCE(
            SUM(
              CASE
                WHEN type = 'market' THEN quantity * purchase_price
                ELSE total_value
              END
            ), 0
          ) AS total
         FROM assets
         WHERE user_id = 1
           AND DATE(COALESCE(transaction_date, created_at)) BETWEEN ? AND ?`,
        [range.startDate, range.endDate],
      ),
      db.query(
        `SELECT COALESCE(SUM(balance), 0) AS total
         FROM wallets
         WHERE user_id = 1 AND is_active = 1`,
      ),
      db.query(
        `SELECT COALESCE(SUM(remaining_amount), 0) AS total
         FROM debts
         WHERE user_id = 1 AND status = 'active'`,
      ),
      db.query(
        `SELECT type, ticker, quantity, total_value, purchase_price
         FROM assets
         WHERE user_id = 1`,
      ),
      db.query(
        `SELECT DATE_FORMAT(transaction_date, '%Y-%m') AS ym,
                SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
                SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
         FROM transactions
         WHERE user_id = 1 AND transaction_date BETWEEN ? AND ?
         GROUP BY ym
         ORDER BY ym ASC`,
        [range.startDate, range.endDate],
      ),
      db.query(
        `SELECT DATE_FORMAT(DATE(COALESCE(transaction_date, created_at)), '%Y-%m') AS ym,
                COALESCE(SUM(
                  CASE
                    WHEN type = 'market' THEN quantity * purchase_price
                    ELSE total_value
                  END
                ), 0) AS investment
         FROM assets
         WHERE user_id = 1
           AND DATE(COALESCE(transaction_date, created_at)) BETWEEN ? AND ?
         GROUP BY ym
         ORDER BY ym ASC`,
        [range.startDate, range.endDate],
      ),
      db.query(
        `SELECT category, COALESCE(SUM(amount), 0) AS total
         FROM transactions
         WHERE user_id = 1 AND type = 'income' AND transaction_date BETWEEN ? AND ?
         GROUP BY category
         ORDER BY total DESC
         LIMIT 8`,
        [range.startDate, range.endDate],
      ),
      db.query(
        `SELECT category, COALESCE(SUM(amount), 0) AS total
         FROM transactions
         WHERE user_id = 1 AND type = 'expense' AND transaction_date BETWEEN ? AND ?
         GROUP BY category
         ORDER BY total DESC
         LIMIT 8`,
        [range.startDate, range.endDate],
      ),
      db.query(
        `SELECT COALESCE(NULLIF(TRIM(description), ''), category, 'Lainnya') AS merchant,
                COALESCE(SUM(amount), 0) AS total,
                COUNT(*) AS count
         FROM transactions
         WHERE user_id = 1 AND type = 'expense' AND transaction_date BETWEEN ? AND ?
         GROUP BY merchant
         ORDER BY total DESC
         LIMIT 8`,
        [range.startDate, range.endDate],
      ),
    ]);

    const assetValues = await Promise.all(
      assetRows.map(async (asset) => {
        if (asset.type === "market" && asset.ticker) {
          try {
            const { unitPriceIdr } = await getMarketQuoteInIdr(asset.ticker);
            return unitPriceIdr * Number(asset.quantity || 0);
          } catch {
            return Number(asset.purchase_price || 0) * Number(asset.quantity || 0);
          }
        }
        return Number(asset.total_value || 0);
      }),
    );
    const totalAssets = assetValues.reduce((sum, v) => sum + v, 0);

    const income = Number(incomeRows[0]?.total) || 0;
    const expense = Number(expenseRows[0]?.total) || 0;
    const investment = Number(investmentRows[0]?.total) || 0;
    const netCashFlow = income - expense;
    const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;

    const cashBalance = Number(walletRows[0]?.total) || 0;
    const totalLiabilities = Number(liabilityRows[0]?.total) || 0;
    const netWorth = cashBalance + totalAssets - totalLiabilities;

    const trendMap = new Map();
    for (const row of trendTxRows) {
      trendMap.set(row.ym, {
        month: row.ym,
        income: Number(row.income) || 0,
        expense: Number(row.expense) || 0,
        investment: 0,
      });
    }

    for (const row of trendInvestmentRows) {
      if (!trendMap.has(row.ym)) {
        trendMap.set(row.ym, {
          month: row.ym,
          income: 0,
          expense: 0,
          investment: Number(row.investment) || 0,
        });
      } else {
        const current = trendMap.get(row.ym);
        current.investment = Number(row.investment) || 0;
      }
    }

    const monthlyTrend = Array.from(trendMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => ({
        ...item,
        net: item.income - item.expense,
      }));

    res.json({
      period: range,
      summary: {
        income,
        expense,
        investment,
        netCashFlow,
        savingsRate,
      },
      position: {
        totalAssets,
        totalLiabilities,
        netWorth,
      },
      monthlyTrend,
      categories: {
        income: incomeCategoryRows.map((row) => ({
          category: row.category || "Lainnya",
          total: Number(row.total) || 0,
        })),
        expense: expenseCategoryRows.map((row) => ({
          category: row.category || "Lainnya",
          total: Number(row.total) || 0,
        })),
      },
      topMerchants: merchantRows.map((row) => ({
        merchant: row.merchant || "Lainnya",
        total: Number(row.total) || 0,
        count: Number(row.count) || 0,
      })),
      comparison: {
        income,
        investment,
        expense,
        net: income - expense,
      },
    });
  } catch (err) {
    return handleApiError(req, res, err, "Terjadi kesalahan pada server");
  }
});

app.get("/api/market/suggest", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json([]);

    const qLower = q.toLowerCase();

    const curated = CURATED_TICKER_SUGGESTIONS.filter(
      (item) =>
        item.symbol.toLowerCase().includes(qLower) ||
        item.name.toLowerCase().includes(qLower),
    ).map((item) => ({ ...item, source: "curated" }));

    let remote = [];
    try {
      const searchResult = await yahooFinance.search(q, {
        quotesCount: 12,
        newsCount: 0,
      });

      remote = (searchResult?.quotes || [])
        .map((item) => ({
          symbol: item.symbol,
          name: item.shortname || item.longname || item.symbol,
          exchange: item.exchange || item.exchDisp || "Market",
          source: "yahoo",
        }))
        .filter((item) => Boolean(item.symbol));
    } catch (err) {
      console.error("Ticker suggestion fallback to curated:", err.message);
    }

    const combined = [...curated, ...remote];
    const unique = [];
    const seen = new Set();
    for (const item of combined) {
      const key = String(item.symbol).toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }

    res.json(unique.slice(0, 10));
  } catch (err) {
    return handleApiError(req, res, err, "Gagal mencari ticker");
  }
});

app.get("/api/debts", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT d.*, w.name AS wallet_name
       FROM debts d
       LEFT JOIN wallets w ON w.id = d.wallet_id
       WHERE d.user_id = 1
         AND NOT (d.status = 'paid' AND d.updated_at < DATE_SUB(NOW(), INTERVAL 7 DAY))
       ORDER BY d.created_at DESC, d.id DESC`,
    );

    res.json(rows.map(normalizeDebtRow));
  } catch (err) {
    return handleApiError(req, res, err, "Terjadi kesalahan pada server");
  }
});

app.get("/api/debts/installments", async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 5, 1),
      100,
    );
    const [rows] = await db.query(
      `SELECT di.id, di.debt_id, d.name AS debt_name, di.amount, di.paid_at as date, di.notes
       FROM debt_installments di
       INNER JOIN debts d ON d.id = di.debt_id
       WHERE di.user_id = 1
       ORDER BY di.paid_at DESC, di.id DESC
       LIMIT ?`,
      [limit],
    );

    res.json(
      rows.map((row) => ({
        id: row.id,
        debtId: row.debt_id,
        debtName: row.debt_name,
        amount: Number(row.amount) || 0,
        date: row.date,
        notes: row.notes || "",
      })),
    );
  } catch (err) {
    return handleApiError(req, res, err, "Terjadi kesalahan pada server");
  }
});

app.post(
  "/api/debts/:id/installments",
  strictLimiter,
  param("id").isInt({ min: 1 }).withMessage("ID hutang tidak valid"),
  body("amount").isFloat({ min: 0.01 }).withMessage("Jumlah bayar harus lebih dari 0"),
  body("walletId").optional({ checkFalsy: true }).isInt({ min: 1 }).withMessage("Wallet ID tidak valid"),
  body("notes").optional().trim().isLength({ max: 255 }),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const debtId = Number(req.params.id);
      const amount = Number(req.body.amount);
      const walletId = req.body.walletId ? Number(req.body.walletId) : null;
      const notes = req.body.notes || "";
      const txDate = toDateOnly(new Date());

      await connection.beginTransaction();

      // 1. Get Debt Info
      const [debtRows] = await connection.query(
        `SELECT * FROM debts WHERE id = ? AND user_id = 1 LIMIT 1`,
        [debtId]
      );

      if (debtRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Hutang tidak ditemukan" });
      }

      const debt = debtRows[0];

      if (debt.status === "paid" || Number(debt.remaining_amount || 0) <= 0) {
        await connection.rollback();
        return res.status(400).json({ error: "Hutang ini sudah lunas." });
      }

      // 2. Insert Installment Record
      await connection.query(
        `INSERT INTO debt_installments (debt_id, user_id, amount, paid_at, notes) VALUES (?, 1, ?, ?, ?)`,
        [debtId, amount, txDate, notes]
      );

      // 3. Update Debt table
      const newPaidAmount = Number(debt.paid_amount || 0) + amount;
      const newRemaining = Math.max(0, Number(debt.remaining_amount || 0) - amount);
      const newElapsed = Number(debt.elapsed_months || 0) + 1;
      const newStatus = newRemaining <= 0 ? "paid" : "active";

      await connection.query(
        `UPDATE debts SET paid_amount = ?, remaining_amount = ?, elapsed_months = ?, status = ? WHERE id = ?`,
        [newPaidAmount, newRemaining, newElapsed, newStatus, debtId]
      );

      // 4. Handle Wallet Deduction if walletId is provided
      if (walletId) {
        const [walletRows] = await connection.query(
          `SELECT id FROM wallets WHERE id = ? AND user_id = 1 LIMIT 1`,
          [walletId]
        );

        if (walletRows.length === 0) {
          await connection.rollback();
          return res.status(400).json({ error: "Dompet tidak ditemukan" });
        }

        // Insert Transaction Expense
        await connection.query(
          `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date, debt_id)
           VALUES (1, ?, 'expense', ?, 'Cicilan Hutang', ?, ?, ?)`,
          [
            walletId,
            amount,
            `Pembayaran Cicilan: ${debt.name}`,
            txDate,
            debtId
          ]
        );

        // Deduct Wallet Balance
        await connection.query(
          `UPDATE wallets SET balance = balance - ? WHERE id = ?`,
          [amount, walletId]
        );
      }

      await connection.commit();
      res.json({ success: true });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  }
);

app.post(
  "/api/debts",
  strictLimiter,
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Nama hutang wajib diisi")
    .isLength({ max: 100 })
    .withMessage("Nama hutang maksimal 100 karakter"),
  body("principal")
    .isFloat({ min: 100 })
    .withMessage("Pokok hutang minimal 100"),
  body("tenorMonths").isInt({ min: 0 }).withMessage("Tenor tidak boleh negatif"),
  body("annualInterestRate")
    .optional({ checkFalsy: true })
    .isFloat({ min: 0, max: 100 })
    .withMessage("Bunga antara 0-100%"),
  body("interestRate")
    .optional({ checkFalsy: true })
    .isFloat({ min: 0, max: 100 })
    .withMessage("Bunga antara 0-100%"),
  body("walletId")
    .optional({ checkFalsy: true })
    .isInt({ min: 1 })
    .withMessage("Wallet ID tidak valid"),
  body("notes")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Notes maksimal 500 karakter"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const {
        name,
        lenderName,
        type,
        debtType,
        principal,
        dpAmount,
        annualInterestRate,
        interestRate,
        interestType,
        tenorMonths,
        startDate,
        dueDateDay,
        walletId,
        autoDebit,
        notes,
        elapsedMonths = 0,
      } = req.body;

      const cleanName = String(name || "").trim();
      const cleanLender = lenderName ? String(lenderName).trim() : null;
      const debtTypeValue = String(debtType || type || "other");
      const principalValue = Number(principal);
      const dpValue = Number(dpAmount) || 0;
      const interestRateValue = Number(interestRate ?? annualInterestRate ?? 0);
      const interestTypeValue = interestType || 'fixed';
      const tenorMonthsValue = Number(tenorMonths);
      const elapsedMonthsValue = Number(elapsedMonths || 0);
      const startDateValue = startDate
        ? toDateOnly(startDate)
        : toDateOnly(new Date());
      const dueDateDayValue = dueDateDay ? Number(dueDateDay) : null;
      const walletIdValue = walletId ? Number(walletId) : null;
      const autoDebitValue = !!autoDebit;

      const snapshot = calculateDebtSnapshot(
        principalValue,
        dpValue,
        interestRateValue,
        interestTypeValue,
        tenorMonthsValue,
        elapsedMonthsValue,
      );

      await connection.beginTransaction();

      if (walletIdValue) {
        const [walletRows] = await connection.query(
          `SELECT id FROM wallets WHERE id = ? AND user_id = 1 LIMIT 1`,
          [walletIdValue],
        );

        if (walletRows.length === 0) {
          await connection.rollback();
          return res.status(404).json({ error: "Dompet tidak ditemukan" });
        }
      }

      const [insertResult] = await connection.query(
        `INSERT INTO debts (
          user_id, name, lender_name, type, principal, dp_amount, annual_interest_rate, interest_type, tenor_months,
          monthly_payment, paid_amount, remaining_amount, elapsed_months, status,
          start_date, due_date_day, wallet_id, auto_debit, notes
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cleanName,
          cleanLender,
          debtTypeValue,
          principalValue,
          dpValue,
          interestRateValue,
          interestTypeValue,
          tenorMonthsValue,
          snapshot.monthlyPayment,
          snapshot.paidAmount,
          snapshot.remainingAmount,
          snapshot.paidMonths,
          snapshot.status,
          startDateValue,
          dueDateDayValue,
          walletIdValue,
          autoDebitValue,
          notes ? String(notes).trim() : null,
        ],
      );

      const debtId = insertResult.insertId;
      const installmentRows = [];

      for (let index = 0; index < snapshot.paidMonths; index += 1) {
        const isLast = index === snapshot.paidMonths - 1;
        const priorPaid = snapshot.monthlyPayment * index;
        const amount = isLast
          ? roundMoney(Math.max(0, snapshot.paidAmount - priorPaid))
          : snapshot.monthlyPayment;

        if (amount <= 0) continue;

        installmentRows.push([
          debtId,
          1,
          amount,
          addMonthsToDate(startDateValue, index + 1),
          `Cicilan ${index + 1}`,
        ]);
      }

      if (installmentRows.length > 0) {
        await connection.query(
          `INSERT INTO debt_installments (debt_id, user_id, amount, paid_at, notes) VALUES ?`,
          [installmentRows],
        );
      }

      // Potong saldo dompet dan catat transaksi pengeluaran DP jika DP diisi pada hutang baru
      if (dpValue > 0 && walletIdValue && elapsedMonthsValue === 0) {
        await connection.query(
          `UPDATE wallets SET balance = balance - ? WHERE id = ?`,
          [dpValue, walletIdValue],
        );

        await connection.query(
          `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date, debt_id)
           VALUES (1, ?, 'expense', ?, 'Uang Muka / DP', ?, ?, ?)`,
          [
            walletIdValue,
            dpValue,
            `Uang Muka (DP): ${cleanName}`,
            startDateValue,
            debtId,
          ],
        );
      }

      await connection.commit();

      const [createdRows] = await db.query(
        `SELECT d.*, w.name AS wallet_name
         FROM debts d
         LEFT JOIN wallets w ON w.id = d.wallet_id
         WHERE d.id = ? AND d.user_id = 1 LIMIT 1`,
        [debtId],
      );

      res.json({
        success: true,
        debt: normalizeDebtRow(createdRows[0]),
        installmentsCreated: installmentRows.length,
      });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

app.delete(
  "/api/debts/:id",
  strictLimiter,
  param("id").isInt({ min: 1 }).withMessage("ID hutang tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const debtId = Number(req.params.id);

      await connection.beginTransaction();

      const [debtRows] = await connection.query(
        `SELECT id FROM debts WHERE id = ? AND user_id = 1 LIMIT 1`,
        [debtId],
      );

      if (debtRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Hutang tidak ditemukan" });
      }

      // Balikkan efek saldo dompet dari transaksi cicilan & DP terkait hutang ini
      const [walletAdjustments] = await connection.query(
        `SELECT wallet_id,
                SUM(CASE WHEN type = 'expense' THEN amount WHEN type = 'income' THEN -amount ELSE 0 END) AS reverse_delta
           FROM transactions
          WHERE user_id = 1 AND debt_id = ?
          GROUP BY wallet_id`,
        [debtId],
      );

      for (const row of walletAdjustments) {
        const walletId = Number(row.wallet_id);
        const reverseDelta = Number(row.reverse_delta) || 0;
        if (!walletId || reverseDelta === 0) continue;

        await connection.query(
          `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
          [reverseDelta, walletId],
        );
      }

      await connection.query(
        `DELETE FROM transactions WHERE user_id = 1 AND debt_id = ?`,
        [debtId],
      );

      await connection.query(`DELETE FROM debts WHERE id = ? AND user_id = 1`, [
        debtId,
      ]);
      await connection.commit();

      res.json({ success: true });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

// --- ASSET TRACKER API ---

app.get("/api/assets", async (req, res) => {
  try {
    const forceRefresh = req.query.force === "1";
    const [rows] = await db.query(`
      SELECT a.*, 
      (SELECT SUM(amount) FROM transactions WHERE asset_id = a.id AND type = 'income') as total_yield
      FROM assets a WHERE a.user_id = 1 ORDER BY a.created_at DESC
    `);

    // Proses harga real-time untuk aset tipe 'market'
    const processedAssets = await Promise.all(
      rows.map(async (asset) => {
        if (asset.type === "market" && asset.ticker) {
          try {
            const { unitPriceIdr, priceSource, priceUpdatedAt } =
              await getMarketQuoteInIdr(asset.ticker, { forceRefresh });

            return {
              ...asset,
              current_unit_price: unitPriceIdr,
              current_value: unitPriceIdr * Number(asset.quantity),
              price_source: priceSource,
              price_updated_at: priceUpdatedAt,
            };
          } catch (err) {
            console.error(`Gagal fetch ticker ${asset.ticker}:`, err.message);
            return {
              ...asset,
              current_unit_price: Number(asset.purchase_price) || 0,
              current_value:
                Number(asset.purchase_price) * Number(asset.quantity),
              price_source: "purchase-fallback",
              price_updated_at: null,
            };
          }
        }
        return {
          ...asset,
          price_source: "manual",
          price_updated_at: null,
        };
      }),
    );

    res.json(processedAssets);
  } catch (err) {
    return handleApiError(req, res, err, "Terjadi kesalahan pada server");
  }
});

app.post(
  "/api/assets",
  strictLimiter,
  body("ticker")
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 20 })
    .withMessage("Ticker maksimal 20 karakter"),
  body("name")
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 100 })
    .withMessage("Nama aset maksimal 100 karakter"),
  body("quantity")
    .isFloat({ min: 0.001 })
    .withMessage("Jumlah harus angka positif"),
  body("purchase_price")
    .isFloat({ min: 0 })
    .withMessage("Harga beli tidak boleh negatif"),
  body("total_value")
    .optional({ nullable: true, checkFalsy: true })
    .isFloat({ min: 0 })
    .withMessage("Total nilai tidak boleh negatif"),
  body("wallet_id")
    .optional({ nullable: true, checkFalsy: true })
    .isInt({ min: 1 })
    .withMessage("Wallet ID tidak valid"),
  body("transaction_date")
    .optional({ nullable: true, checkFalsy: true })
    .isISO8601()
    .withMessage("Format tanggal tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const {
        ticker,
        name,
        quantity,
        purchase_price,
        total_value,
        broker,
        unit_type,
        wallet_id,
        transaction_date,
      } = req.body;
      const finalTxDate = toDateOnly(transaction_date || new Date());
      const normalizedTicker =
        typeof ticker === "string" ? ticker.trim().toUpperCase() : "";
      let inferredType = normalizedTicker ? "market" : "custom";
      const parsedWalletId = wallet_id ? Number(wallet_id) : null;

      // Validasi ticker jika user mengisi ticker (mode otomatis jadi market)
      let finalTicker = normalizedTicker || null;

      if (finalTicker) {
        try {
          // --- LOGIKA CERDAS: Auto-Correction Ticker ---
          let quote = null;
          const attempts = [
            finalTicker, // Asli (misal: BTC-USD atau BBCA.JK)
            `${finalTicker}-USD`, // Jika itu Crypto (BTC -> BTC-USD)
            `${finalTicker}.JK`, // Jika itu Saham Indo (BBCA -> BBCA.JK)
          ];

          let found = false;
          for (const t of attempts) {
            try {
              quote = await yahooFinance.quote(t);
              if (quote) {
                finalTicker = t; // Gunakan yang berhasil ditemukan
                found = true;
                break;
              }
            } catch (e) {
              continue;
            }
          }

          if (!found) {
            return res.status(400).json({
              error: `Ticker '${finalTicker}' tidak ditemukan di pasar Global maupun Lokal.`,
            });
          }
        } catch (e) {
          return res.status(400).json({
            error: "Terjadi kesalahan sistem saat memvalidasi ticker.",
          });
        }
      }

      await connection.beginTransaction();

      if (parsedWalletId) {
        const [walletRows] = await connection.query(
          `SELECT id FROM wallets WHERE id = ? AND user_id = 1 LIMIT 1`,
          [parsedWalletId],
        );
        if (walletRows.length === 0) {
          await connection.rollback();
          return res.status(404).json({ error: "Dompet tidak ditemukan" });
        }
      }

      const [result] = await connection.query(
        `INSERT INTO assets (user_id, type, ticker, name, quantity, purchase_price, total_value, broker, unit_type, wallet_id, transaction_date) 
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          inferredType,
          finalTicker,
          name || finalTicker,
          quantity,
          purchase_price,
          total_value,
          broker,
          unit_type,
          parsedWalletId,
          finalTxDate,
        ],
      );

      const assetId = result.insertId;

      // LOGIKA OTOMATIS: Potong Saldo Dompet jika wallet_id dipilih
      if (parsedWalletId) {
        const amountToDeduct =
          inferredType === "market"
            ? Number(purchase_price) * Number(quantity)
            : Number(total_value);

        // 1. Masukkan ke tabel Transaksi sebagai Pengeluaran Investasi (Diberi tag asset_id)
        await connection.query(
          `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date, asset_id) 
         VALUES (1, ?, 'expense', ?, 'Investasi', ?, ?, ?)`,
          [
            parsedWalletId,
            amountToDeduct,
            `Pembelian Aset: ${name || finalTicker}`,
            finalTxDate,
            assetId,
          ],
        );

        // 2. Update Saldo Dompet
        await connection.query(
          `UPDATE wallets SET balance = balance - ? WHERE id = ?`,
          [amountToDeduct, parsedWalletId],
        );
      }

      await connection.commit();

      res.json({ success: true, id: assetId });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

app.post(
  "/api/assets/yield",
  strictLimiter,
  body("asset_id")
    .isInt({ min: 1 })
    .withMessage("Asset ID harus angka positif"),
  body("wallet_id")
    .isInt({ min: 1 })
    .withMessage("Wallet ID harus angka positif"),
  body("amount")
    .isFloat({ min: 0.01 })
    .withMessage("Jumlah harus angka positif"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Deskripsi maksimal 500 karakter"),
  body("transaction_date")
    .optional()
    .isISO8601()
    .withMessage("Format tanggal tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const { asset_id, wallet_id, amount, description, transaction_date } =
        req.body;
      const finalDate =
        transaction_date || new Date().toISOString().split("T")[0];
      const amountNum = Number(amount);

      await connection.beginTransaction();

      // 1. Masukkan ke tabel Transaksi sebagai Pendapatan Aset
      await connection.query(
        `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date, asset_id) 
       VALUES (1, ?, 'income', ?, 'Hasil Investasi', ?, ?, ?)`,
        [
          wallet_id,
          amountNum,
          description || "Hasil berkala dari aset",
          finalDate,
          asset_id,
        ],
      );

      // 2. Tambah Saldo Dompet
      await connection.query(
        `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
        [amountNum, wallet_id],
      );

      await connection.commit();

      res.json({ success: true });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

app.post(
  "/api/assets/withdraw",
  strictLimiter,
  body("asset_id").isInt({ min: 1 }).withMessage("Asset ID harus angka positif"),
  body("wallet_id").isInt({ min: 1 }).withMessage("Wallet ID harus angka positif"),
  body("withdrawn_amount").isFloat({ min: 0.01 }).withMessage("Jumlah ditarik harus angka positif"),
  body("withdrawn_quantity").optional({ checkFalsy: true }).isFloat({ min: 0 }).withMessage("Kuantitas ditarik harus angka positif"),
  body("transaction_date").optional({ checkFalsy: true }).isISO8601().withMessage("Format tanggal tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const { asset_id, wallet_id, withdrawn_amount, withdrawn_quantity, transaction_date, description } = req.body;
      const finalDate = transaction_date || new Date().toISOString().split("T")[0];
      const amountNum = Number(withdrawn_amount);
      const qtyNum = withdrawn_quantity ? Number(withdrawn_quantity) : null;

      await connection.beginTransaction();

      // Get asset details
      const [assetRows] = await connection.query(`SELECT * FROM assets WHERE id = ? AND user_id = 1`, [asset_id]);
      if (assetRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Asset tidak ditemukan" });
      }
      const asset = assetRows[0];

      const [walletRows] = await connection.query(
        `SELECT id FROM wallets WHERE id = ? AND user_id = 1 LIMIT 1`,
        [wallet_id],
      );
      if (walletRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Dompet tidak ditemukan" });
      }

      if (asset.type === "market" && qtyNum !== null && qtyNum > Number(asset.quantity || 0)) {
        await connection.rollback();
        return res.status(400).json({ error: "Kuantitas penarikan melebihi jumlah unit yang dimiliki" });
      }

      // 1. Insert Transaction (Tarik Modal)
      await connection.query(
        `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date, asset_id) 
       VALUES (1, ?, 'income', ?, 'Penjualan Aset', ?, ?, ?)`,
        [wallet_id, amountNum, description || `Tarik modal dari ${asset.name}`, finalDate, asset_id]
      );

      // 2. Add Wallet Balance
      await connection.query(
        `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
        [amountNum, wallet_id]
      );

      // 3. Deduct Asset Value/Quantity
      if (asset.type === 'market' && qtyNum !== null) {
        const newQty = Math.max(0, Number(asset.quantity) - qtyNum);
        await connection.query(`UPDATE assets SET quantity = ? WHERE id = ?`, [newQty, asset_id]);
      } else {
        const newValue = Math.max(0, Number(asset.total_value) - amountNum);
        await connection.query(`UPDATE assets SET total_value = ? WHERE id = ?`, [newValue, asset_id]);
      }

      await connection.commit();
      res.json({ success: true });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

app.delete(
  "/api/assets/:id",
  strictLimiter,
  param("id").isInt({ min: 1 }).withMessage("ID aset tidak valid"),
  validateRequest,
  async (req, res) => {
    const connection = await db.getConnection();
    try {
      const { id } = req.params;
      const assetId = Number(id);

      await connection.beginTransaction();

      const [assetRows] = await connection.query(
        `SELECT id FROM assets WHERE id = ? AND user_id = 1 LIMIT 1`,
        [assetId],
      );

      if (assetRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "Aset tidak ditemukan" });
      }

      // Balikkan efek transaksi aset ke saldo dompet agar dashboard tetap sinkron.
      const [walletAdjustments] = await connection.query(
        `SELECT wallet_id,
                SUM(CASE WHEN type = 'expense' THEN amount WHEN type = 'income' THEN -amount ELSE 0 END) AS reverse_delta
           FROM transactions
          WHERE user_id = 1 AND asset_id = ?
          GROUP BY wallet_id`,
        [assetId],
      );

      for (const row of walletAdjustments) {
        const walletId = Number(row.wallet_id);
        const reverseDelta = Number(row.reverse_delta) || 0;
        if (!walletId || reverseDelta === 0) continue;

        await connection.query(
          `UPDATE wallets SET balance = balance + ? WHERE id = ?`,
          [reverseDelta, walletId],
        );
      }

      await connection.query(
        `DELETE FROM transactions WHERE user_id = 1 AND asset_id = ?`,
        [assetId],
      );

      await connection.query(
        `DELETE FROM assets WHERE id = ? AND user_id = 1`,
        [assetId],
      );

      await connection.commit();

      res.json({ success: true });
    } catch (err) {
      await connection.rollback();
      return handleApiError(req, res, err, "Terjadi kesalahan pada server");
    } finally {
      connection.release();
    }
  },
);

// ==========================================
// CHATBOT AI WEB ENDPOINT
// ==========================================
app.post("/api/chat", strictLimiter, async (req, res) => {
  try {
    const { message, file, history = [], pendingTx, walletId: reqWalletId, walletName: reqWalletName } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY belum dikonfigurasi di server." });
    }

    const userId = 1; // Default user
    const today = toDateOnly(new Date());

    // Ambil data dompet aktif pengguna
    const [walletRows] = await db.query(
      "SELECT id, name, balance FROM wallets WHERE user_id = ? AND is_active = 1",
      [userId]
    );
    const totalBalance = walletRows.reduce((sum, w) => sum + Number(w.balance || 0), 0);
    const walletContext = walletRows.map(w => `${w.name}: Rp ${Number(w.balance).toLocaleString("id-ID")}`).join(", ");
    const availableWalletNames = walletRows.map(w => w.name);

    // ========================================================
    // FAST PATH: Konfirmasi dompet untuk transaksi pending
    // (Bisa dari klik tombol dompet atau ketik nama dompet)
    // ========================================================
    if (pendingTx && Number(pendingTx.amount) > 0) {
      let targetWallet = null;
      if (reqWalletId) {
        targetWallet = walletRows.find(w => w.id === Number(reqWalletId));
      } else if (reqWalletName) {
        targetWallet = walletRows.find(w => w.name.toLowerCase() === reqWalletName.toLowerCase());
      } else if (message) {
        const cleanMsg = message.toLowerCase().trim();
        targetWallet = walletRows.find(w => 
          cleanMsg === w.name.toLowerCase() ||
          cleanMsg.includes(w.name.toLowerCase()) ||
          w.name.toLowerCase().includes(cleanMsg)
        );
      }

      if (targetWallet) {
        const amount = Number(pendingTx.amount || 0);
        const txDate = pendingTx.date || today;
        const txCategory = pendingTx.category || "Lainnya";
        const txDesc = pendingTx.description || "Transaksi via AI Chat";
        const txType = pendingTx.type === "income" ? "income" : "expense";

        await db.query(
          `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [userId, targetWallet.id, txType, amount, txCategory, txDesc, txDate]
        );

        await db.query(
          txType === "expense"
            ? "UPDATE wallets SET balance = balance - ? WHERE id = ?"
            : "UPDATE wallets SET balance = balance + ? WHERE id = ?",
          [amount, targetWallet.id]
        );

        const emoji = txType === "expense" ? "🔴" : "🟢";
        const typeLabel = txType === "expense" ? "Pengeluaran" : "Pemasukan";

        return res.json({
          success: true,
          isTransaction: true,
          message: `✅ Berhasil dicatat!\n\n${emoji} **${typeLabel}**\n📝 ${txDesc}\n💰 Rp ${amount.toLocaleString("id-ID")}\n💳 ${targetWallet.name}\n📅 ${txDate}`
        });
      }
    }

    if (!message && !file) {
      return res.status(400).json({ error: "Pesan atau file lampiran tidak boleh kosong" });
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    const historyText = Array.isArray(history) && history.length > 0
      ? "Riwayat Percakapan Sebelumnya:\n" + history.slice(-6).map(h => `${h.type === 'user' ? 'User' : 'AI'}: ${h.text}`).join("\n") + "\n"
      : "";

    const systemInstruction = `Kamu adalah AI Assistant keuangan pribadi cerdas, teliti, dan ramah di aplikasi AIFinance.
Tanggal sistem hari ini: ${today}.
Data Keuangan Pengguna:
- Total Saldo: Rp ${totalBalance.toLocaleString("id-ID")}
- Daftar Dompet Tersedia: [${availableWalletNames.join(", ")}]
- Rincian Saldo: ${walletContext || "Belum ada dompet"}

ATURAN UTAMA:
1. PENCATATAN TRANSAKSI TEKS & SUARA:
   - Jika pengguna ingin mencatat pengeluaran/pemasukan (misal: "beli kopi 25rb", pesan suara transkrip):
     a. Periksa apakah pengguna MENYEBUTKAN nama dompet yang cocok dengan Daftar Dompet Tersedia: [${availableWalletNames.join(", ")}].
     b. JIKA DOMPET DISEBUTKAN DAN JELAS:
        Kembalikan JSON murni:
        {
          "action": "transaction",
          "type": "expense" atau "income",
          "amount": angka murni,
          "category": "Makanan/Transportasi/Belanja/Hiburan/Kesehatan/Tagihan/Gaji/Investasi/Lainnya",
          "wallet_name": "Nama dompet yang cocok dari daftar",
          "date": "${today}",
          "description": "keterangan transaksi"
        }
     c. JIKA PENGGUNA TIDAK MENYEBUTKAN DOMPET:
        JANGAN ASAL MEMILIH DOMPET! Pengguna HARUS dikonfirmasi terlebih dahulu.
        Kembalikan JSON murni:
        {
          "action": "need_wallet",
          "type": "expense" atau "income",
          "amount": angka murni,
          "category": "kategori",
          "description": "keterangan singkat",
          "reply": "Ingin dicatat ke dompet yang mana, bang? Pilihan: ${availableWalletNames.join(", ")}"
        }

2. PEMINDAIAN FOTO STRUK & DOKUMEN PDF (OCR / MULTIMODAL):
   - Jika pengguna melampirkan foto struk belanja, nota, bukti pembayaran/transfer, atau dokumen PDF:
     a. Lakukan analisis dan ekstraksi data secara akurat:
        - Cari Grand Total / Total Bayar / Nominal transaksi (jadikan sebagai amount angka bulat).
        - Cari nama merchant, toko, vendor, atau tujuan transaksi (jadikan sebagai description, misal: "Struk Indomaret", "Starbucks", "Listrik PLN").
        - Tentukan category yang relevan.
        - Periksa tanggal transaksi pada struk jika ada (format YYYY-MM-DD), jika tidak ada gunakan ${today}.
        - Periksa apakah ada indikasi metode pembayaran pada struk (misal tertera "BCA", "Seabank", "Tunai/Cash") yang cocok dengan Daftar Dompet Tersedia: [${availableWalletNames.join(", ")}].
     b. JIKA DOMPET TERTERA DI STRUK / DOKUMEN:
        Kembalikan format "transaction" dengan wallet_name yang cocok.
     c. JIKA DOMPET TIDAK JELAS:
        Kembalikan format "need_wallet" dengan amount dan description yang berhasil diekstrak dari struk tersebut, dan tanyakan dompet mana yang ingin dipakai.

3. JIKA PENGGUNA MENJAWAB PILIHAN DOMPET DARI PERCAKAPAN SEBELUMNYA (misal sebelumnya ditanya dompet, lalu user jawab "BCA" atau "pakai Seabank"):
   Kembalikan format "transaction" lengkap dengan menggabungkan nominal/deskripsi dari riwayat dan dompet yang dipilih user.

4. TANYA JAWAB / CEK SALDO / KONSULTASI / GREETING:
   Kembalikan JSON murni:
   {
     "action": "chat",
     "reply": "Jawaban kamu yang ramah, solutif, dan ringkas sesuai data keuangan pengguna."
   }

KEMBALIKAN HANYA JSON MURNI TANPA MARKDOWN.`;

    const promptParts = [systemInstruction];

    // Jika ada lampiran file (gambar struk atau dokumen PDF)
    if (file && file.data && file.mimeType) {
      const cleanBase64 = String(file.data).replace(/^data:[^;]+;base64,/, "").trim();
      promptParts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: cleanBase64
        }
      });
    }

    if (historyText) promptParts.push(historyText);
    const userPromptText = message 
      ? `Pesan Pengguna: "${message}"` 
      : (file ? "Mohon periksa dan ekstrak data transaksi dari file/foto struk terlampir ini." : "Halo");
    promptParts.push(userPromptText);

    const rawText = await generateWithGeminiFast(genAI, promptParts, true);
    
    let parsedData;
    try {
      parsedData = JSON.parse(String(rawText || "").replace(/```json|```/g, "").trim());
    } catch (e) {
      return res.json({
        success: true,
        isTransaction: false,
        message: String(rawText || "").replace(/```json|```/g, "").trim()
      });
    }

    // Jika pengguna perlu memilih dompet
    if (parsedData.action === "need_wallet") {
      return res.json({
        success: true,
        isTransaction: false,
        needWallet: true,
        pendingTx: {
          type: parsedData.type || "expense",
          amount: Number(parsedData.amount || 0),
          category: parsedData.category || "Lainnya",
          description: parsedData.description || message,
          date: toDateOnly(parsedData.date || today),
        },
        availableWallets: walletRows.map(w => ({
          id: w.id,
          name: w.name,
          balance: Number(w.balance || 0),
        })),
        message: parsedData.reply || `Ingin dicatat ke dompet yang mana, bang? Silakan pilih dompet Anda:`
      });
    }

    // Jika mode percakapan / tanya-jawab
    if (parsedData.action === "chat" || parsedData.reply) {
      return res.json({
        success: true,
        isTransaction: false,
        message: parsedData.reply || "Ada yang bisa saya bantu terkait keuangan Anda?"
      });
    }

    // Jika transaksi lengkap dengan dompet
    if (parsedData.action === "transaction" && parsedData.amount) {
      let walletId = null;
      let finalWalletName = parsedData.wallet_name || "";
      
      if (finalWalletName && walletRows.length > 0) {
        const found = walletRows.find(w => 
          w.name.toLowerCase() === finalWalletName.toLowerCase() ||
          w.name.toLowerCase().includes(finalWalletName.toLowerCase()) ||
          finalWalletName.toLowerCase().includes(w.name.toLowerCase())
        );
        if (found) {
          walletId = found.id;
          finalWalletName = found.name;
        }
      }
      
      // JIKA DOMPET BELUM JELAS ATAU TIDAK DITEMUKAN, MAKESURE DULU! JANGAN ASAL CATAT!
      if (!walletId) {
        return res.json({
          success: true,
          isTransaction: false,
          needWallet: true,
          pendingTx: {
            type: parsedData.type || "expense",
            amount: Number(parsedData.amount || 0),
            category: parsedData.category || "Lainnya",
            description: parsedData.description || message,
            date: parsedData.date || today,
          },
          availableWallets: walletRows.map(w => ({
            id: w.id,
            name: w.name,
            balance: Number(w.balance || 0),
          })),
          message: `Ingin dicatat ke dompet yang mana, bang? Pilihan dompet Anda: ${availableWalletNames.join(", ")}`
        });
      }

      const amount = Number(parsedData.amount || 0);
      const txDate = parsedData.date || today;
      const txCategory = parsedData.category || "Lainnya";
      const txDesc = parsedData.description || "Transaksi via AI Chat";
      const txType = parsedData.type === "income" ? "income" : "expense";
      
      // Insert transaction
      await db.query(
        `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, walletId, txType, amount, txCategory, txDesc, txDate]
      );
      
      // Update wallet balance
      await db.query(
        txType === "expense"
          ? "UPDATE wallets SET balance = balance - ? WHERE id = ?"
          : "UPDATE wallets SET balance = balance + ? WHERE id = ?",
        [amount, walletId]
      );

      const emoji = txType === "expense" ? "🔴" : "🟢";
      const typeLabel = txType === "expense" ? "Pengeluaran" : "Pemasukan";
      
      return res.json({
        success: true,
        isTransaction: true,
        message: `✅ Berhasil dicatat!\n\n${emoji} **${typeLabel}**\n📝 ${txDesc}\n💰 Rp ${amount.toLocaleString("id-ID")}\n💳 ${finalWalletName}\n📅 ${txDate}`
      });
    }

    return res.json({
      success: true,
      isTransaction: false,
      message: "Saya siap membantu mencatat transaksi atau menjawab pertanyaan seputar keuangan Anda!"
    });

  } catch (error) {
    console.error("Chat API Error:", error);
    res.status(500).json({ error: "Terjadi kesalahan internal server." });
  }
});

if (!process.env.VERCEL) {
  app.listen(port, "0.0.0.0", () => {
    console.log(`🚀 Server running on http://0.0.0.0:${port} (DB: ${db.isPostgres ? "Supabase Postgres" : "Local MySQL"})`);
  });
}

module.exports = app;
