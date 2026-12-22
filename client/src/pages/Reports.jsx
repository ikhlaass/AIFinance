import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileDown,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Wallet,
  BarChart3,
  PieChart,
  Store,
  Sparkles,
  Printer,
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import { formatRp, formatCompactRp } from "../lib/format";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
);

const formatMonth = (ym) => {
  if (!ym || !String(ym).includes("-")) return ym;
  const [year, month] = String(ym).split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString("id-ID", { month: "short", year: "numeric" });
};

const CATEGORY_COLORS = [
  "#3B82F6",
  "#F58220",
  "#22C55E",
  "#F5D358",
  "#EC4899",
  "#06B6D4",
  "#14B8A6",
  "#EF4444",
];

const RANK_BADGE_TONES = [
  "bg-[#F5D358] text-[#1C1917]",
  "bg-[#38BDF8] text-white",
  "bg-[#F58220] text-white",
  "bg-[#22C55E] text-white",
];

const PERIOD_OPTIONS = [
  { key: "this-month", label: "Bulan Ini" },
  { key: "last-3-months", label: "3 Bulan" },
  { key: "this-year", label: "Tahun Ini" },
  { key: "custom", label: "Custom" },
];

const emptyReport = {
  period: {
    periodKey: "this-month",
    label: "Bulan Ini",
    startDate: "",
    endDate: "",
  },
  summary: {
    income: 0,
    expense: 0,
    investment: 0,
    netCashFlow: 0,
    savingsRate: 0,
  },
  position: {
    totalAssets: 0,
    totalLiabilities: 0,
    netWorth: 0,
  },
  monthlyTrend: [],
  categories: {
    income: [],
    expense: [],
  },
  topMerchants: [],
  comparison: {
    income: 0,
    investment: 0,
    expense: 0,
    net: 0,
  },
};

const Reports = () => {
  const [report, setReport] = useState(emptyReport);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState("this-month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ period });
      if (period === "custom" && customStart && customEnd) {
        params.set("start_date", customStart);
        params.set("end_date", customEnd);
      }

      const response = await fetch(
        `/api/reports/overview?${params.toString()}`,
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal memuat laporan");

      setReport({
        ...emptyReport,
        ...data,
        summary: { ...emptyReport.summary, ...(data.summary || {}) },
        position: { ...emptyReport.position, ...(data.position || {}) },
        categories: {
          income: data.categories?.income || [],
          expense: data.categories?.expense || [],
        },
        comparison: { ...emptyReport.comparison, ...(data.comparison || {}) },
      });
    } catch (error) {
      console.error("Report fetch error:", error);
      setReport(emptyReport);
    } finally {
      setIsLoading(false);
    }
  }, [period, customStart, customEnd]);

  useEffect(() => {
    if (period === "custom" && (!customStart || !customEnd)) return;
    fetchReport();
  }, [period, customStart, customEnd, fetchReport]);

  useEffect(() => {
    const handlePortfolioChanged = () => fetchReport();
    document.addEventListener("portfolio-changed", handlePortfolioChanged);
    return () =>
      document.removeEventListener("portfolio-changed", handlePortfolioChanged);
  }, [fetchReport]);

  const trendData = useMemo(() => {
    const labels = report.monthlyTrend.map((item) => formatMonth(item.month));

    return {
      labels,
      datasets: [
        {
          label: "Pemasukan",
          data: report.monthlyTrend.map((item) => Number(item.income) || 0),
          backgroundColor: "#22C55E",
          borderRadius: 8,
          maxBarThickness: 28,
        },
        {
          label: "Pengeluaran",
          data: report.monthlyTrend.map((item) => Number(item.expense) || 0),
          backgroundColor: "#EC4899",
          borderRadius: 8,
          maxBarThickness: 28,
        },
        {
          label: "Investasi",
          data: report.monthlyTrend.map((item) => Number(item.investment) || 0),
          backgroundColor: "#3B82F6",
          borderRadius: 8,
          maxBarThickness: 28,
        },
      ],
    };
  }, [report.monthlyTrend]);

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "72%",
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#1C1917",
        padding: 10,
        cornerRadius: 10,
      },
    },
  };

  const incomeCategoryData = useMemo(
    () => ({
      labels: report.categories.income.map((item) => item.category),
      datasets: [
        {
          data: report.categories.income.map((item) => Number(item.total) || 0),
          backgroundColor: report.categories.income.map(
            (_, idx) => CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
          ),
          borderWidth: 0,
          borderRadius: 8,
        },
      ],
    }),
    [report.categories.income],
  );

  const expenseCategoryData = useMemo(
    () => ({
      labels: report.categories.expense.map((item) => item.category),
      datasets: [
        {
          data: report.categories.expense.map(
            (item) => Number(item.total) || 0,
          ),
          backgroundColor: report.categories.expense.map(
            (_, idx) => CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
          ),
          borderWidth: 0,
          borderRadius: 8,
        },
      ],
    }),
    [report.categories.expense],
  );

  const topBase = Math.max(
    Number(report.comparison.income) || 0,
    Number(report.comparison.investment) || 0,
    Number(report.comparison.expense) || 0,
    1,
  );

  const topMerchantBase = Math.max(
    ...report.topMerchants.map((item) => Number(item.total) || 0),
    1,
  );

  const totalIncomeCategory = report.categories.income.reduce(
    (sum, item) => sum + (Number(item.total) || 0),
    0,
  );

  const totalExpenseCategory = report.categories.expense.reduce(
    (sum, item) => sum + (Number(item.total) || 0),
    0,
  );

  const debtToAssetRatio =
    Number(report.position.totalAssets) > 0
      ? (Number(report.position.totalLiabilities || 0) /
          Number(report.position.totalAssets || 0)) *
        100
      : 0;

  const exportCsv = () => {
    const rows = [
      ["Metrik", "Nominal"],
      ["Pemasukan", report.summary.income],
      ["Pengeluaran", report.summary.expense],
      ["Investasi", report.summary.investment],
      ["Net Cash Flow", report.summary.netCashFlow],
      ["Total Aset", report.position.totalAssets],
      ["Total Kewajiban", report.position.totalLiabilities],
      ["Kekayaan Bersih", report.position.netWorth],
    ];

    const csv =
      "data:text/csv;charset=utf-8," + rows.map((r) => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csv);
    link.download = `laporan-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 sm:space-y-5 pb-24 animate-in fade-in duration-500 min-w-0 overflow-x-hidden">
      {/* Row 1: Butter-Yellow Hero Net Worth + Pill Period Selector */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 items-stretch min-w-0">
        <article className="bento-hero-card relative overflow-hidden rounded-[1.45rem] p-5 sm:p-7 flex flex-col justify-between min-w-0">
          <div className="pointer-events-none absolute -top-8 -right-6 w-36 h-36 rounded-full bg-white/45 blur-xl" />
          <div className="pointer-events-none absolute -bottom-10 left-8 w-28 h-28 rounded-full bg-[#FFFBEB]/65 blur-lg" />

          <div className="relative z-10 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] bento-hero-muted truncate">
                Kekayaan Bersih • {report.period.label || "Bulan Ini"}
              </p>
              <span className="inline-flex items-center rounded-full bg-[#22C55E] text-white px-2.5 py-0.5 text-[10px] font-bold shrink-0">
                Debt Ratio {debtToAssetRatio.toFixed(1)}%
              </span>
            </div>

            <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight tabular-nums whitespace-nowrap truncate">
              {formatRp(report.position.netWorth)}
            </h2>
            {report.period.startDate && report.period.endDate ? (
              <p className="mt-1 text-xs font-semibold bento-hero-muted truncate">
                Periode: {report.period.startDate} s/d {report.period.endDate}
              </p>
            ) : null}

            <div className="mt-5 h-px w-full bento-hero-divider" />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 min-w-0">
              <div className="bento-hero-pill rounded-2xl px-3.5 py-2.5 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider bento-hero-muted truncate">
                  Total Aset
                </p>
                <p
                  className="mt-0.5 text-sm sm:text-lg font-extrabold tabular-nums whitespace-nowrap truncate"
                  title={formatRp(report.position.totalAssets)}
                >
                  {formatRp(report.position.totalAssets)}
                </p>
              </div>
              <div className="bento-hero-pill rounded-2xl px-3.5 py-2.5 text-right min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider bento-hero-muted truncate">
                  Total Kewajiban
                </p>
                <p
                  className="mt-0.5 text-sm sm:text-lg font-extrabold tabular-nums whitespace-nowrap truncate"
                  title={formatRp(report.position.totalLiabilities)}
                >
                  {formatRp(report.position.totalLiabilities)}
                </p>
              </div>
            </div>
          </div>
        </article>

        {/* Period Pill Selector + Export */}
        <article className="surface-card-lg p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-extrabold text-text-main uppercase tracking-wider">
                  Periode Laporan
                </p>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Pilih rentang waktu analisis keuangan
                </p>
              </div>
              {isLoading && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F58220]/15 text-[#C25313]">
                  Memuat...
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-card-alt border border-card-border">
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setPeriod(opt.key)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
                      active
                        ? "bg-[#D96B27] text-white shadow-xs"
                        : "text-text-soft hover:text-text-main"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {period === "custom" ? (
              <div className="grid grid-cols-2 gap-2 pt-1 animate-in fade-in duration-200">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-card-border bg-card-alt text-xs font-semibold text-text-main outline-none focus:border-brand"
                />
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-card-border bg-card-alt text-xs font-semibold text-text-main outline-none focus:border-brand"
                />
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-card-border">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full bg-card-alt border border-card-border text-xs sm:text-sm font-bold text-text-main hover:border-[#D96B27]/50 transition-all active:scale-95 cursor-pointer"
            >
              <Printer size={15} className="text-[#D96B27]" /> Cetak PDF
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full bg-[#3B6EC2] hover:bg-[#325FA9] text-xs sm:text-sm font-bold text-white transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <FileDown size={15} /> Unduh CSV
            </button>
          </div>
        </article>
      </section>

      {/* Row 2: 4 Colorful Bento Summary Cards */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 min-w-0">
        {/* Total Pemasukan (Mint Emerald Wash) */}
        <article className="rounded-[1.35rem] border border-[#34D399]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F3FCF7] to-[#D1FAE5] p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#065F46] truncate">
              Total Pemasukan
            </p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0">
              <TrendingUp size={14} />
            </span>
          </div>
          <h3
            className="mt-2 text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
            title={formatRp(report.summary.income)}
          >
            {formatCompactRp(report.summary.income)}
          </h3>
          <span className="mt-2 inline-flex w-fit rounded-full bg-[#22C55E]/18 text-[#065F46] px-2.5 py-0.5 text-[10px] font-bold">
            Arus Masuk
          </span>
        </article>

        {/* Total Pengeluaran (Blush Rose Wash) */}
        <article className="rounded-[1.35rem] border border-[#F472B6]/30 bg-gradient-to-b from-[#FAF9F6] via-[#FFF6FA] to-[#FCE7F3] p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#9D174D] truncate">
              Total Pengeluaran
            </p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#EC4899] text-white flex items-center justify-center shrink-0">
              <TrendingDown size={14} />
            </span>
          </div>
          <h3
            className="mt-2 text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
            title={formatRp(report.summary.expense)}
          >
            {formatCompactRp(report.summary.expense)}
          </h3>
          <span className="mt-2 inline-flex w-fit rounded-full bg-[#EC4899]/18 text-[#9D174D] px-2.5 py-0.5 text-[10px] font-bold">
            Arus Keluar
          </span>
        </article>

        {/* Total Investasi (Sky Blue Wash) */}
        <article className="rounded-[1.35rem] border border-[#38BDF8]/30 bg-gradient-to-b from-[#FAF9F6] via-[#F2F9FF] to-[#DBEAFE] p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#0369A1] truncate">
              Investasi Baru
            </p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0">
              <PiggyBank size={14} />
            </span>
          </div>
          <h3
            className="mt-2 text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
            title={formatRp(report.summary.investment)}
          >
            {formatCompactRp(report.summary.investment)}
          </h3>
          <span className="mt-2 inline-flex w-fit rounded-full bg-[#38BDF8]/20 text-[#0369A1] px-2.5 py-0.5 text-[10px] font-bold">
            Alokasi Aset
          </span>
        </article>

        {/* Net Cash Flow (Warm Peach/Orange Wash) */}
        <article className="rounded-[1.35rem] border border-[#F58220]/30 bg-gradient-to-b from-[#FAF9F6] via-[#FFF8F2] to-[#FFEDD5] p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#9A3412] truncate">
              Net Cash Flow
            </p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#F58220] text-white flex items-center justify-center shrink-0">
              <Wallet size={14} />
            </span>
          </div>
          <h3
            className="mt-2 text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
            title={formatRp(report.summary.netCashFlow)}
          >
            {formatCompactRp(report.summary.netCashFlow)}
          </h3>
          <span className="mt-2 inline-flex w-fit rounded-full bg-[#F58220]/20 text-[#9A3412] px-2.5 py-0.5 text-[10px] font-bold">
            Saving Rate {Number(report.summary.savingsRate || 0).toFixed(1)}%
          </span>
        </article>
      </section>

      {/* Row 3: Monthly Trend + Income Breakdown */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="surface-card-lg p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-text-main">
                Tren Bulanan
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Perbandingan pemasukan, pengeluaran & investasi
              </p>
            </div>
            <span className="w-8 h-8 rounded-full bg-[#3B82F6]/15 text-[#2563EB] flex items-center justify-center">
              <BarChart3 size={16} />
            </span>
          </div>
          <div className="h-[260px] flex-1">
            {report.monthlyTrend.length > 0 ? (
              <Bar
                data={trendData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: "bottom" },
                  },
                  scales: {
                    x: { grid: { display: false }, border: { display: false } },
                    y: {
                      grid: { color: "rgba(28, 25, 23, 0.06)" },
                      border: { display: false },
                    },
                  },
                }}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-text-muted text-sm">
                Belum ada data transaksi pada periode ini
              </div>
            )}
          </div>
        </div>

        <div className="surface-card-lg p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-text-main">
                Pemasukan per Kategori
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Distribusi sumber pemasukan periode ini
              </p>
            </div>
            <span className="w-8 h-8 rounded-full bg-[#22C55E]/15 text-[#16A34A] flex items-center justify-center">
              <PieChart size={16} />
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-4 items-center flex-1">
            <div className="relative h-[180px] flex items-center justify-center">
              {report.categories.income.length > 0 ? (
                <>
                  <Doughnut data={incomeCategoryData} options={doughnutOptions} />
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Total
                    </span>
                    <span className="text-sm font-extrabold text-text-main tabular-nums">
                      {formatCompactRp(totalIncomeCategory)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-text-muted text-sm">
                  Belum ada data pemasukan
                </div>
              )}
            </div>
            <div className="space-y-2">
              {report.categories.income.map((item, idx) => {
                const val = Number(item.total) || 0;
                const pct =
                  totalIncomeCategory > 0
                    ? (val / totalIncomeCategory) * 100
                    : 0;
                const dotColor = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                return (
                  <div
                    key={`${item.category}-${idx}`}
                    className="rounded-2xl border border-card-border bg-card-alt/70 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-text-main truncate">
                          {item.category}
                        </p>
                        <p className="text-[10px] font-semibold text-text-muted">
                          {pct.toFixed(1)}% kontribusi
                        </p>
                      </div>
                    </div>
                    <span className="text-xs sm:text-sm font-extrabold text-[#16A34A] whitespace-nowrap tabular-nums shrink-0">
                      {formatRp(val)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Row 4: Expense Breakdown + Top Merchants Leaderboard */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="surface-card-lg p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-text-main">
                Pengeluaran per Kategori
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Alokasi pos pengeluaran periode ini
              </p>
            </div>
            <span className="w-8 h-8 rounded-full bg-[#EC4899]/15 text-[#DB2777] flex items-center justify-center">
              <PieChart size={16} />
            </span>
          </div>
          <div className="flex flex-col gap-5 flex-1">
            <div className="relative h-[240px] w-full max-w-[260px] mx-auto flex items-center justify-center">
              {report.categories.expense.length > 0 ? (
                <>
                  <Doughnut
                    data={expenseCategoryData}
                    options={doughnutOptions}
                  />
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Total Keluar
                    </span>
                    <span className="text-base font-extrabold text-text-main tabular-nums mt-0.5">
                      {formatCompactRp(totalExpenseCategory)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-text-muted text-sm">
                  Belum ada data pengeluaran
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
              {report.categories.expense.map((item, idx) => {
                const val = Number(item.total) || 0;
                const pct =
                  totalExpenseCategory > 0
                    ? (val / totalExpenseCategory) * 100
                    : 0;
                const dotColor = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                return (
                  <div
                    key={`${item.category}-${idx}`}
                    className="rounded-2xl border border-card-border bg-card-alt/70 p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: dotColor }}
                        />
                        <p className="text-xs font-bold text-text-main truncate">
                          {item.category}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold text-text-muted shrink-0">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <span className="text-sm font-extrabold text-text-main whitespace-nowrap tabular-nums">
                      {formatRp(val)}
                    </span>
                    <div className="h-1.5 rounded-full bg-card overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: dotColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {report.categories.expense.length > 0 && (() => {
              const topCat = report.categories.expense[0];
              const topCatVal = Number(topCat?.total) || 0;
              const topCatPct =
                totalExpenseCategory > 0
                  ? (topCatVal / totalExpenseCategory) * 100
                  : 0;
              const avgPerCat =
                totalExpenseCategory / report.categories.expense.length;
              return (
                <div className="mt-auto grid grid-cols-3 gap-2.5 pt-2 border-t border-card-border/70">
                  <div className="rounded-2xl border border-[#38BDF8]/30 bg-gradient-to-b from-[#F8FBFF] to-[#E0F2FE] px-3 py-2.5 min-w-0">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#1E3A8A] truncate">
                      Terbesar
                    </p>
                    <p className="text-xs font-extrabold text-[#0F172A] truncate mt-0.5">
                      {topCat?.category || "-"}
                    </p>
                    <p className="text-[10px] font-bold text-[#1D4ED8] tabular-nums">
                      {topCatPct.toFixed(1)}%
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#FDBA74]/35 bg-gradient-to-b from-[#FFFBF5] to-[#FFEDD5] px-3 py-2.5 min-w-0">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#9A3412] truncate">
                      Rata-rata
                    </p>
                    <p className="text-xs font-extrabold text-[#0F172A] truncate mt-0.5 tabular-nums">
                      {formatCompactRp(avgPerCat)}
                    </p>
                    <p className="text-[10px] font-bold text-[#C25313]">
                      per kategori
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#34D399]/35 bg-gradient-to-b from-[#F5FCF8] to-[#D1FAE5] px-3 py-2.5 min-w-0">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#065F46] truncate">
                      Savings Rate
                    </p>
                    <p className="text-xs font-extrabold text-[#0F172A] truncate mt-0.5 tabular-nums">
                      {Number(report.summary.savingsRate || 0).toFixed(1)}%
                    </p>
                    <p className="text-[10px] font-bold text-[#047857]">
                      {report.categories.expense.length} pos aktif
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Top Merchants Leaderboard (matching Image 2 Peringkat Sopir) */}
        <div className="surface-card-lg p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-text-main">
                Pos Pengeluaran Terbesar
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Peringkat transaksi keluar terbanyak
              </p>
            </div>
            <span className="w-8 h-8 rounded-full bg-[#F58220]/15 text-[#EA580C] flex items-center justify-center">
              <Store size={16} />
            </span>
          </div>

          {report.topMerchants.length > 0 ? (
            <div className="space-y-2.5 flex-1">
              {report.topMerchants.map((item, idx) => {
                const pct = Math.min(
                  100,
                  ((Number(item.total) || 0) / topMerchantBase) * 100,
                );
                const rankTone =
                  RANK_BADGE_TONES[idx] || "bg-card text-text-soft border border-card-border";
                const barColor = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                return (
                  <div
                    key={`${item.merchant}-${idx}`}
                    className="rounded-2xl border border-card-border p-3 bg-card-alt/70"
                  >
                    <div className="flex items-center justify-between gap-3 min-w-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${rankTone}`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-text-main truncate">
                            {item.merchant}
                          </p>
                          <p className="text-[10px] text-text-muted font-medium">
                            {item.count} transaksi
                          </p>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm font-extrabold text-text-main whitespace-nowrap tabular-nums shrink-0">
                        {formatRp(item.total)}
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-card overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-[240px] flex items-center justify-center text-text-muted text-sm">
              Belum ada data pengeluaran pada periode ini
            </div>
          )}
        </div>
      </section>

      {/* Row 5: Comparison Summary */}
      <section className="surface-card-lg p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-text-main">
              Ringkasan Perbandingan Arus Kas
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Pemasukan vs investasi vs pengeluaran
            </p>
          </div>
          <span className="w-8 h-8 rounded-full bg-[#F5D358]/40 text-[#854D0E] flex items-center justify-center">
            <Sparkles size={16} />
          </span>
        </div>

        {[
          {
            label: "Pemasukan",
            value: Number(report.comparison.income) || 0,
            color: "bg-gradient-to-r from-[#4ADE80] to-[#16A34A]",
            text: "text-[#16A34A]",
          },
          {
            label: "Investasi",
            value: Number(report.comparison.investment) || 0,
            color: "bg-gradient-to-r from-[#60A5FA] to-[#2563EB]",
            text: "text-[#2563EB]",
          },
          {
            label: "Pengeluaran",
            value: Number(report.comparison.expense) || 0,
            color: "bg-gradient-to-r from-[#F472B6] to-[#DB2777]",
            text: "text-[#DB2777]",
          },
        ].map((row) => (
          <div key={row.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
              <span className="text-text-main">{row.label}</span>
              <span className={`${row.text} tabular-nums`}>
                {formatRp(row.value)}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-card-alt overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${row.color}`}
                style={{
                  width: `${Math.min(100, (row.value / topBase) * 100)}%`,
                }}
              />
            </div>
          </div>
        ))}

        <div className="pt-3 border-t border-card-border flex items-center justify-between">
          <span className="text-sm font-bold text-text-main">
            Selisih Bersih
          </span>
          <span
            className={`text-xl sm:text-2xl font-extrabold tabular-nums ${
              Number(report.comparison.net) >= 0
                ? "text-[#16A34A]"
                : "text-[#DB2777]"
            }`}
          >
            {Number(report.comparison.net) >= 0 ? "+" : ""}
            {formatRp(report.comparison.net)}
          </span>
        </div>
      </section>
    </div>
  );
};

export default Reports;
