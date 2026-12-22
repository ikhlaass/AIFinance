const db = require("./db");
require("dotenv").config();

async function seedMockup() {
  const connection = await db.getConnection();
  try {
    console.log("Seeding realistic mockup data for AIFinance...");
    await connection.beginTransaction();

    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    await connection.query("TRUNCATE TABLE ai_assignment_logs");
    await connection.query("TRUNCATE TABLE debt_reminder_job_logs");
    await connection.query("TRUNCATE TABLE debt_reminder_logs");
    await connection.query("TRUNCATE TABLE debt_installments");
    await connection.query("TRUNCATE TABLE debts");
    await connection.query("TRUNCATE TABLE transactions");
    await connection.query("TRUNCATE TABLE assets");
    await connection.query("TRUNCATE TABLE wallets");
    await connection.query("SET FOREIGN_KEY_CHECKS = 1");

    // 1. Ensure main user exists
    await connection.query(
      `INSERT INTO users (id, name, email)
       VALUES (1, 'Idrus', 'andi.ikhlas107@gmail.com')
       ON DUPLICATE KEY UPDATE name = VALUES(name), email = VALUES(email)`,
    );

    // 2. Wallets
    const walletsData = [
      { name: "BCA", balance: 38450000 },
      { name: "SeaBank", balance: 54200000 },
      { name: "GoPay", balance: 3150000 },
      { name: "Tunai (Cash)", balance: 1450000 },
    ];
    const walletIds = {};
    for (const w of walletsData) {
      const [res] = await connection.query(
        `INSERT INTO wallets (user_id, name, balance, is_active) VALUES (1, ?, ?, 1)`,
        [w.name, w.balance],
      );
      walletIds[w.name] = res.insertId;
    }

    // 3. Assets (Market + Custom)
    await connection.query(
      `INSERT INTO assets (user_id, type, ticker, name, quantity, purchase_price, total_value, broker, unit_type, wallet_id, transaction_date)
       VALUES
       (1, 'market', 'BBCA.JK', 'Bank Central Asia', 1500, 9400, 14100000, 'Stockbit', 'Lembar', ?, '2026-10-12'),
       (1, 'market', 'BTC-USD', 'Bitcoin', 0.045, 1150000000, 51750000, 'Indodax', 'BTC', ?, '2026-11-05'),
       (1, 'custom', NULL, 'Apartemen Studio', 1, 320000000, 420000000, 'Properti Pribadi', 'Unit', ?, '2025-06-15'),
       (1, 'custom', NULL, 'Emas Antam 25g', 25, 1420000, 38750000, 'Brankas Pribadi', 'Gram', ?, '2026-10-20'),
       (1, 'custom', NULL, 'Reksa Dana Pasar Uang', 1, 45000000, 45000000, 'Bibit', 'Portofolio', ?, '2026-11-18')`,
      [
        walletIds["BCA"],
        walletIds["SeaBank"],
        walletIds["BCA"],
        walletIds["BCA"],
        walletIds["SeaBank"],
      ],
    );

    // 4. Transactions (Oct, Nov, Dec 2026 — rich December data + 28-day heatmap coverage)
    const txRows = [
      // Oktober 2026
      ["BCA", "income", 18000000, "Gaji", "Gaji Bulanan Oktober", "2026-10-01"],
      ["BCA", "expense", 3200000, "Tagihan", "Cicilan & Listrik Oktober", "2026-10-05"],
      ["GoPay", "expense", 1850000, "Makanan", "Makan & Kopi Oktober", "2026-10-14"],
      ["BCA", "expense", 2400000, "Belanja", "Perlengkapan Rumah", "2026-10-22"],

      // November 2026 (termasuk akhir Nov untuk 28-day heatmap)
      ["BCA", "income", 18500000, "Gaji", "Gaji Bulanan November", "2026-11-01"],
      ["SeaBank", "income", 3200000, "Freelance", "Audit Aplikasi Mobile", "2026-11-14"],
      ["BCA", "expense", 2950000, "Tagihan", "Tagihan Apartemen & Internet", "2026-11-10"],
      ["GoPay", "expense", 185000, "Makanan", "Groceries Mingguan", "2026-11-25"],
      ["Tunai (Cash)", "expense", 45000, "Makanan", "Nasi Padang Siang", "2026-11-26"],
      ["GoPay", "expense", 68000, "Transport", "GoRide Stasiun PP", "2026-11-26"],
      ["BCA", "expense", 420000, "Belanja", "Beli Sepatu Lari", "2026-11-27"],
      ["GoPay", "expense", 92000, "Makanan", "Kopi & Snack Sore", "2026-11-28"],
      ["Tunai (Cash)", "expense", 150000, "Transport", "Isi BBM Pertamax", "2026-11-29"],
      ["GoPay", "expense", 135000, "Hiburan", "Nonton Bioskop XXI", "2026-11-30"],

      // Desember 2026 (Bulan Berjalan — Pemasukan)
      ["BCA", "income", 18500000, "Gaji", "Gaji Bulanan Desember", "2026-12-01"],
      ["BCA", "income", 4500000, "Freelance", "Desain UI Dashboard Klien", "2026-12-10"],
      ["SeaBank", "income", 1250000, "Investasi", "Dividen Saham BBCA", "2026-12-15"],
      ["SeaBank", "income", 3500000, "Bonus", "Bonus Kinerja Akhir Tahun", "2026-12-20"],

      // Desember 2026 (Bulan Berjalan — Pengeluaran harian bervariasi)
      ["GoPay", "expense", 54000, "Makanan", "Kopi Kenangan & Roti", "2026-12-01"],
      ["BCA", "expense", 1850000, "Tagihan", "Listrik PLN & Air", "2026-12-02"],
      ["BCA", "expense", 485000, "Tagihan", "Internet Fiber Biznet", "2026-12-03"],
      ["GoPay", "expense", 125000, "Makanan", "Makan Siang Tim", "2026-12-04"],
      ["Tunai (Cash)", "expense", 180000, "Transport", "Isi BBM & Parkir", "2026-12-05"],
      ["BCA", "expense", 1150000, "Belanja", "Belanja Bulanan Superindo", "2026-12-06"],
      ["GoPay", "expense", 76000, "Transport", "Tol & GoCar Malam", "2026-12-07"],
      ["BCA", "expense", 650000, "Kesehatan", "Gym Membership Bulanan", "2026-12-08"],
      ["GoPay", "expense", 165000, "Makanan", "Dinner Sushi Tei", "2026-12-10"],
      ["BCA", "expense", 890000, "Belanja", "Uniqlo Kemeja Kerja", "2026-12-11"],
      ["GoPay", "expense", 249000, "Hiburan", "Spotify & Netflix Family", "2026-12-12"],
      ["Tunai (Cash)", "expense", 95000, "Makanan", "Sate Taichan Malam", "2026-12-13"],
      ["BCA", "expense", 320000, "Kesehatan", "Vitamin & Apotek", "2026-12-14"],
      ["GoPay", "expense", 142000, "Transport", "GoRide Kantor 3 Hari", "2026-12-15"],
      ["BCA", "expense", 2333333, "Tagihan", "Cicilan MacBook Pro M4", "2026-12-16"],
      ["GoPay", "expense", 215000, "Makanan", "Pesan Makan Keluarga", "2026-12-17"],
      ["BCA", "expense", 740000, "Belanja", "Hadiah Akhir Tahun", "2026-12-18"],
      ["Tunai (Cash)", "expense", 160000, "Transport", "BBM Pertamax Full", "2026-12-19"],
      ["GoPay", "expense", 310000, "Hiburan", "Nonton & Makan Weekend", "2026-12-20"],
      ["GoPay", "expense", 88000, "Makanan", "Sarapan & Kopi Pagi", "2026-12-21"],
      ["BCA", "expense", 1221667, "Tagihan", "Cicilan Kredit Motor", "2026-12-21"],
      ["GoPay", "expense", 65000, "Makanan", "Makan Siang Nasi Goreng", "2026-12-22"],
      ["GoPay", "expense", 42000, "Transport", "GoRide Meeting", "2026-12-22"],
    ];

    for (const [walletName, type, amount, category, desc, date] of txRows) {
      await connection.query(
        `INSERT INTO transactions (user_id, wallet_id, type, amount, category, description, transaction_date)
         VALUES (1, ?, ?, ?, ?, ?, ?)`,
        [walletIds[walletName], type, amount, category, desc, date],
      );
    }

    // 5. Debts + Installments
    const [kprRes] = await connection.query(
      `INSERT INTO debts (
        user_id, name, lender_name, type, principal, dp_amount, annual_interest_rate, interest_type,
        tenor_months, monthly_payment, paid_amount, remaining_amount, elapsed_months, status,
        start_date, due_date_day, wallet_id, auto_debit, notes
      ) VALUES (1, 'KPR Apartemen Studio', 'Bank Mandiri', 'mortgage', 320000000, 64000000, 6.50, 'fixed',
        120, 3520000, 63360000, 359040000, 18, 'active', '2025-06-15', 15, ?, 1, 'Auto-debit rekening utama')`,
      [walletIds["BCA"]],
    );

    const [macRes] = await connection.query(
      `INSERT INTO debts (
        user_id, name, lender_name, type, principal, dp_amount, annual_interest_rate, interest_type,
        tenor_months, monthly_payment, paid_amount, remaining_amount, elapsed_months, status,
        start_date, due_date_day, wallet_id, auto_debit, notes
      ) VALUES (1, 'Cicilan MacBook Pro M4', 'BCA Card', 'credit-card', 28000000, 0, 0.00, 'fixed',
        12, 2333333, 11666665, 16333335, 5, 'active', '2026-07-16', 16, ?, 1, 'Cicilan 0% 12 bulan')`,
      [walletIds["BCA"]],
    );

    const [motorRes] = await connection.query(
      `INSERT INTO debts (
        user_id, name, lender_name, type, principal, dp_amount, annual_interest_rate, interest_type,
        tenor_months, monthly_payment, paid_amount, remaining_amount, elapsed_months, status,
        start_date, due_date_day, wallet_id, auto_debit, notes
      ) VALUES (1, 'Kredit Motor NMAX', 'Adira Finance', 'vehicle', 34000000, 6000000, 9.00, 'flat',
        24, 1376667, 13766670, 19273338, 10, 'active', '2026-02-21', 21, ?, 0, 'Jatuh tempo tanggal 21')`,
      [walletIds["BCA"]],
    );

    await connection.query(
      `INSERT INTO debts (
        user_id, name, lender_name, type, principal, dp_amount, annual_interest_rate, interest_type,
        tenor_months, monthly_payment, paid_amount, remaining_amount, elapsed_months, status,
        start_date, due_date_day, wallet_id, auto_debit, notes
      ) VALUES (1, 'PayLater Perlengkapan Kerja', 'SPayLater', 'paylater', 4200000, 0, 0.00, 'fixed',
        3, 1400000, 4200000, 0, 3, 'paid', '2026-08-10', 10, ?, 0, 'Sudah lunas tepat waktu')`,
      [walletIds["GoPay"]],
    );

    await connection.query(
      `INSERT INTO debt_installments (debt_id, user_id, amount, paid_at, notes)
       VALUES
       (?, 1, 3520000, '2026-12-15', 'Cicilan KPR Desember'),
       (?, 1, 2333333, '2026-12-16', 'Cicilan ke-5 MacBook'),
       (?, 1, 1376667, '2026-12-21', 'Cicilan ke-10 Motor')`,
      [kprRes.insertId, macRes.insertId, motorRes.insertId],
    );

    // 6. AI Assignment Logs
    await connection.query(
      `INSERT INTO ai_assignment_logs (user_id, method, amount, category, description, chosen_wallet_id, confidence, reason, candidates, source)
       VALUES
       (1, 'deterministic_scored', 54000, 'Makanan', 'Kopi Kenangan & Roti', ?, 0.9400, 'Kecocokan riwayat merchant e-wallet harian', ?, 'chat'),
       (1, 'llm_fallback', 1850000, 'Tagihan', 'Listrik PLN & Air', ?, 0.8800, 'Tagihan rutin dibayar melalui rekening bank utama', ?, 'api'),
       (1, 'manual_override', 1250000, 'Investasi', 'Dividen Saham BBCA', ?, 0.7800, 'Pengguna mengonfirmasi masuk ke SeaBank', ?, 'chat')`,
      [
        walletIds["GoPay"],
        JSON.stringify([
          { id: walletIds["GoPay"], name: "GoPay", confidence: 0.94 },
          { id: walletIds["Tunai (Cash)"], name: "Tunai (Cash)", confidence: 0.42 },
        ]),
        walletIds["BCA"],
        JSON.stringify([
          { id: walletIds["BCA"], name: "BCA", confidence: 0.88 },
          { id: walletIds["SeaBank"], name: "SeaBank", confidence: 0.61 },
        ]),
        walletIds["SeaBank"],
        JSON.stringify([
          { id: walletIds["SeaBank"], name: "SeaBank", confidence: 0.78 },
          { id: walletIds["BCA"], name: "BCA", confidence: 0.71 },
        ]),
      ],
    );

    await connection.commit();
    console.log("Mockup data seeded successfully!");
    process.exit(0);
  } catch (err) {
    await connection.rollback();
    console.error("Failed to seed mockup data:", err);
    process.exit(1);
  } finally {
    connection.release();
  }
}

seedMockup();
