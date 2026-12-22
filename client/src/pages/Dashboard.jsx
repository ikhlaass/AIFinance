import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import TrendChart from "../components/TrendChart";
import CategoryChart from "../components/CategoryChart";
import TransactionItem from "../components/TransactionItem";
import WalletGrid from "../components/WalletGrid";
import { SkeletonStatRow, SkeletonRows } from "../components/Skeleton";
import {
  ArrowUpRight,
  Receipt,
  Briefcase,
  HandCoins,
  PieChart,
  TrendingUp,
  TrendingDown,
  Wallet,
} from "lucide-react";

import { formatRp, formatCompactRp } from "../lib/format";

const DASHBOARD_TX_LIMIT = 28;
const DASHBOARD_TX_VISIBLE = 5;
const DASHBOARD_TX_RECENT_DAYS = 30;

const SparkArea = ({
  color = "#FFFFFF",
  fillOpacity = 0.34,
  points = "0,32 20,20 40,28 60,12 80,22 102,8 122,16 140,6",
}) => {
  const gradId = React.useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 140 38"
      className="w-full h-9 overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={fillOpacity} />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,38 ${points} 140,38`} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

// Two-tone vertical capsule bars matching Analitik's Pengiriman card (Blue + Yellow cap)
const DualToneBars = ({
  bars = [
    { h: 52, main: "#60A5FA", cap: "#FDE047" },
    { h: 78, main: "#38BDF8", cap: "#FBBF24" },
    { h: 60, main: "#60A5FA", cap: "#FDE047" },
    { h: 94, main: "#3B82F6", cap: "#FBBF24" },
    { h: 68, main: "#38BDF8", cap: "#FDE047" },
    { h: 86, main: "#2563EB", cap: "#FBBF24" },
  ],
}) => (
  <div
    className="flex items-end justify-between gap-1 sm:gap-1.5 h-9 w-full max-w-[140px] pt-1"
    aria-hidden="true"
  >
    {bars.map((bar, idx) => (
      <div
        key={idx}
        className="w-2 sm:w-2.5 rounded-full overflow-hidden flex flex-col justify-end"
        style={{ height: `${bar.h}%`, backgroundColor: bar.main }}
      >
        <span
          className="w-full h-1.5 rounded-full shrink-0 mb-auto"
          style={{ backgroundColor: bar.cap }}
        />
      </div>
    ))}
  </div>
);

const ColorfulMiniBars = ({
  bars = [
    { h: 50, color: "#3B82F6" },
    { h: 74, color: "#10B981" },
    { h: 48, color: "#F59E0B" },
    { h: 92, color: "#10B981" },
    { h: 66, color: "#38BDF8" },
    { h: 84, color: "#FDE047" },
  ],
}) => (
  <div
    className="flex items-end justify-between gap-1 sm:gap-1.5 h-9 w-full max-w-[140px] pt-1"
    aria-hidden="true"
  >
    {bars.map((bar, idx) => (
      <span
        key={idx}
        className="w-2 sm:w-2.5 rounded-full transition-all duration-300"
        style={{
          height: `${bar.h}%`,
          backgroundColor: bar.color,
        }}
      />
    ))}
  </div>
);

const HEATMAP_TONES = [
  "bg-card-alt border-card-border",
  "bg-[#FEF08A] border-[#FDE047]/60",
  "bg-[#FACC15] border-[#EAB308]/50",
  "bg-[#F58220] border-[#EA580C]/50",
];

const Dashboard = () => {
  const [summary, setSummary] = useState({
    income: 0,
    expense: 0,
    net_cash_flow: 0,
    net_worth: 0,
    total_assets_val: 0,
    total_liabilities: 0,
    cash_balance: 0,
    market_assets_val: 0,
    static_assets_val: 0,
    market_assets_count: 0,
    static_assets_count: 0,
  });
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const totalAssetPool =
    Number(summary.market_assets_val || 0) +
    Number(summary.static_assets_val || 0);
  const marketShare =
    totalAssetPool > 0
      ? (Number(summary.market_assets_val || 0) / totalAssetPool) * 100
      : 0;
  const staticShare =
    totalAssetPool > 0
      ? (Number(summary.static_assets_val || 0) / totalAssetPool) * 100
      : 0;

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        const [summaryRes, transRes] = await Promise.all([
          fetch("/api/dashboard/summary").then((res) => res.json()),
          fetch(`/api/transactions?limit=${DASHBOARD_TX_LIMIT}`).then((res) =>
            res.json(),
          ),
        ]);

        if (!isMounted) return;

        if (summaryRes && !summaryRes.error) {
          setSummary(summaryRes);
        }
        if (Array.isArray(transRes)) {
          setTransactions(transRes);
        }
      } catch (error) {
        console.error("Dashboard API Error:", error.message);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchData();

    const handlePortfolioChanged = () => {
      fetchData();
    };

    document.addEventListener("portfolio-changed", handlePortfolioChanged);
    return () => {
      isMounted = false;
      document.removeEventListener("portfolio-changed", handlePortfolioChanged);
    };
  }, []);

  const visibleTransactions = useMemo(() => {
    const cutoff = Date.now() - DASHBOARD_TX_RECENT_DAYS * 24 * 60 * 60 * 1000;
    const recent = transactions.filter((tx) => {
      if (!tx?.date) return true;
      const parsed = new Date(tx.date).getTime();
      return Number.isNaN(parsed) || parsed >= cutoff;
    });

    return (recent.length > 0 ? recent : transactions).slice(
      0,
      DASHBOARD_TX_VISIBLE,
    );
  }, [transactions]);

  // 28-day heatmap grid (7 cols x 4 rows) with warm yellow/amber/orange tones
  const activityCells = useMemo(() => {
    const countsByDay = new Map();
    for (const tx of transactions) {
      if (!tx?.date) continue;
      const dayKey = String(tx.date).slice(0, 10);
      countsByDay.set(dayKey, (countsByDay.get(dayKey) || 0) + 1);
    }

    const cells = [];
    const today = new Date();
    for (let i = 27; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const count = countsByDay.get(key) || 0;
      const level = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3;
      cells.push({
        key,
        label: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
        count,
        level,
      });
    }
    return cells;
  }, [transactions]);

  const quickActions = [
    { key: "tx", label: "Transaksi", to: "/transactions", Icon: Receipt, tone: "bg-gradient-to-br from-[#FDBA74] to-[#F58220] text-white" },
    { key: "assets", label: "Aset", to: "/assets", Icon: Briefcase, tone: "bg-gradient-to-br from-[#60A5FA] to-[#2563EB] text-white" },
    { key: "debts", label: "Hutang", to: "/debts", Icon: HandCoins, tone: "bg-gradient-to-br from-[#F472B6] to-[#DB2777] text-white" },
    { key: "reports", label: "Laporan", to: "/reports", Icon: PieChart, tone: "bg-gradient-to-br from-[#4ADE80] to-[#16A34A] text-white" },
  ];

  const savingsRate =
    summary.income > 0
      ? Math.round(((summary.income - summary.expense) / summary.income) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-[1600px] space-y-3.5 sm:space-y-5 pb-8 animate-in fade-in duration-500">
      {/* ROW 1: Mobile = Hero full-width + 3 Colorful Gradient Mini-Cards side-by-side (like Halo, Pak Joko); Desktop = 4 equal cols */}
      {isLoading ? (
        <SkeletonStatRow count={4} />
      ) : (
        <section className="grid grid-cols-3 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4 items-stretch">
          {/* Card 1: Lighter Butter-Yellow Hero Card — Kekayaan Bersih */}
          <article className="col-span-3 sm:col-span-1 bento-hero-card relative overflow-hidden rounded-[1.35rem] p-4 sm:p-5 flex flex-col justify-between min-h-[146px] sm:min-h-[172px]">
            <div className="pointer-events-none absolute -top-6 -right-4 w-28 h-28 rounded-full bg-white/45 blur-xl" />
            <div className="pointer-events-none absolute -bottom-8 left-6 w-24 h-24 rounded-full bg-[#FFFBEB]/65 blur-lg" />

            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] bento-hero-muted">
                  Kekayaan Bersih
                </p>
                <h2
                  className="mt-1 text-2xl sm:text-xl 2xl:text-[1.4rem] font-extrabold tracking-tight tabular-nums whitespace-nowrap"
                  title={formatRp(summary.net_worth)}
                >
                  {formatRp(summary.net_worth)}
                </h2>
              </div>
              <Link
                to="/assets"
                aria-label="Lihat detail aset"
                className="bento-hero-arrow w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105 shadow-xs"
              >
                <ArrowUpRight size={15} strokeWidth={2.5} />
              </Link>
            </div>

            <div className="relative z-10 mt-2 flex items-center gap-1.5 flex-nowrap overflow-hidden">
              <span className="inline-flex items-center rounded-full bg-[#22C55E] text-white px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap shadow-xs">
                Kas {formatCompactRp(summary.cash_balance)}
              </span>
              {Number(summary.total_liabilities || 0) > 0 && (
                <span className="bento-hero-pill inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap">
                  Hutang {formatCompactRp(summary.total_liabilities)}
                </span>
              )}
            </div>

            <div className="relative z-10 mt-auto pt-2">
              <SparkArea
                color="#FFFFFF"
                fillOpacity={0.42}
                points="0,32 20,18 40,26 60,12 80,22 102,8 122,18 140,6"
              />
            </div>
          </article>

          {/* Card 2: Pemasukan — Vivid Sky Blue Gradient Wash + Dual-Tone Bars */}
          <article className="col-span-1 rounded-[1.25rem] sm:rounded-[1.35rem] border border-[#38BDF8]/30 bg-gradient-to-b from-[#FAF9F6] via-[#F2F9FF] to-[#DBEAFE] p-3 sm:p-5 flex flex-col justify-between min-h-[132px] sm:min-h-[172px] shadow-[var(--shadow-card)] transition-all hover:shadow-[var(--shadow-card-hover)]">
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[11px] font-bold uppercase tracking-[0.06em] sm:tracking-[0.1em] text-[#0369A1] truncate">
                  Masuk
                  <span className="hidden sm:inline"> • Bulan Ini</span>
                </p>
                <h3
                  className="mt-1 text-sm sm:text-xl 2xl:text-[1.4rem] font-extrabold text-[#0F172A] tracking-tight tabular-nums whitespace-nowrap truncate"
                  title={formatRp(summary.income)}
                >
                  {formatCompactRp(summary.income)}
                </h3>
              </div>
              <Link
                to="/transactions"
                aria-label="Lihat pemasukan"
                className="hidden sm:flex w-8 h-8 rounded-full bg-[#38BDF8]/25 text-[#0284C7] items-center justify-center shrink-0 hover:scale-105 transition-transform"
              >
                <ArrowUpRight size={15} strokeWidth={2.5} />
              </Link>
            </div>

            <div className="mt-1 sm:mt-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#38BDF8] text-white px-2 py-0.5 text-[9px] sm:text-[10px] font-bold shadow-xs">
                <TrendingUp size={9} />
                <span className="hidden sm:inline">Pemasukan</span>
                <span className="sm:hidden">In</span>
              </span>
            </div>

            <div className="mt-auto pt-2">
              <DualToneBars />
            </div>
          </article>

          {/* Card 3: Pengeluaran — Vivid Rose/Pink Gradient Wash + Magenta Area */}
          <article className="col-span-1 rounded-[1.25rem] sm:rounded-[1.35rem] border border-[#F472B6]/30 bg-gradient-to-b from-[#FAF9F6] via-[#FFF6FA] to-[#FCE7F3] p-3 sm:p-5 flex flex-col justify-between min-h-[132px] sm:min-h-[172px] shadow-[var(--shadow-card)] transition-all hover:shadow-[var(--shadow-card-hover)]">
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[11px] font-bold uppercase tracking-[0.06em] sm:tracking-[0.1em] text-[#9D174D] truncate">
                  Keluar
                  <span className="hidden sm:inline"> • Bulan Ini</span>
                </p>
                <h3
                  className="mt-1 text-sm sm:text-xl 2xl:text-[1.4rem] font-extrabold text-[#0F172A] tracking-tight tabular-nums whitespace-nowrap truncate"
                  title={formatRp(summary.expense)}
                >
                  {formatCompactRp(summary.expense)}
                </h3>
              </div>
              <Link
                to="/transactions"
                aria-label="Lihat pengeluaran"
                className="hidden sm:flex w-8 h-8 rounded-full bg-[#F58220]/20 text-[#EA580C] items-center justify-center shrink-0 hover:scale-105 transition-transform"
              >
                <ArrowUpRight size={15} strokeWidth={2.5} />
              </Link>
            </div>

            <div className="mt-1 sm:mt-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EC4899] text-white px-2 py-0.5 text-[9px] sm:text-[10px] font-bold shadow-xs">
                <TrendingDown size={9} />
                <span className="hidden sm:inline">Pengeluaran</span>
                <span className="sm:hidden">Out</span>
              </span>
            </div>

            <div className="mt-auto pt-2">
              <SparkArea
                color="#EC4899"
                fillOpacity={0.28}
                points="0,28 22,16 44,28 66,12 88,24 112,10 140,18"
              />
            </div>
          </article>

          {/* Card 4: Net Cash Flow — Vivid Mint Emerald Gradient Wash + Colorful Bars */}
          <article className="col-span-1 rounded-[1.25rem] sm:rounded-[1.35rem] border border-[#34D399]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F3FCF7] to-[#D1FAE5] p-3 sm:p-5 flex flex-col justify-between min-h-[132px] sm:min-h-[172px] shadow-[var(--shadow-card)] transition-all hover:shadow-[var(--shadow-card-hover)]">
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[11px] font-bold uppercase tracking-[0.06em] sm:tracking-[0.1em] text-[#065F46] truncate">
                  Cash Flow
                </p>
                <h3
                  className="mt-1 text-sm sm:text-xl 2xl:text-[1.4rem] font-extrabold text-[#0F172A] tracking-tight tabular-nums whitespace-nowrap truncate"
                  title={formatRp(summary.net_cash_flow)}
                >
                  {formatCompactRp(summary.net_cash_flow)}
                </h3>
              </div>
              <Link
                to="/reports"
                aria-label="Lihat laporan"
                className="hidden sm:flex w-8 h-8 rounded-full bg-[#22C55E]/25 text-[#15803D] items-center justify-center shrink-0 hover:scale-105 transition-transform"
              >
                <ArrowUpRight size={15} strokeWidth={2.5} />
              </Link>
            </div>

            <div className="mt-1 sm:mt-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-white shadow-xs ${
                  summary.net_cash_flow >= 0
                    ? "bg-[#22C55E]"
                    : "bg-[#F43F5E]"
                }`}
              >
                <Wallet size={9} />
                {summary.net_cash_flow >= 0 ? "Surplus" : "Defisit"}
                {summary.income > 0 ? ` ${savingsRate}%` : ""}
              </span>
            </div>

            <div className="mt-auto pt-2">
              <ColorfulMiniBars />
            </div>
          </article>
        </section>
      )}

      {/* ROW 2: 3-Column Bento Analytics (6 + 3 + 3 cols on xl; compact 2-col donuts on sm/mobile) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch">
        {/* Left 6 cols: Smooth Area Chart (orange-amber glow + dashed target line) */}
        <div className="sm:col-span-2 lg:col-span-12 xl:col-span-6 surface-card-lg p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-text-main">
                Tren Pengeluaran 30 Hari
              </h3>
              <div className="flex items-center gap-3 mt-1 text-[11px] font-semibold text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#F58220]" />
                  Pengeluaran
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
                  Rata-rata
                </span>
              </div>
            </div>
            <Link
              to="/reports"
              aria-label="Detail laporan"
              className="w-8 h-8 rounded-full bg-[#F58220]/18 text-[#EA580C] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
            >
              <ArrowUpRight size={15} strokeWidth={2.4} />
            </Link>
          </div>
          <TrendChart />
        </div>

        {/* Middle 3 cols: Pos Pengeluaran Ring */}
        <div className="sm:col-span-1 lg:col-span-6 xl:col-span-3 surface-card-lg p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-text-main truncate">
                Pos Pengeluaran
              </h3>
              <p className="text-xs text-text-muted mt-0.5 truncate tabular-nums">
                {formatCompactRp(summary.expense)}
              </p>
            </div>
            <Link
              to="/reports"
              aria-label="Detail pengeluaran kategori"
              className="w-8 h-8 rounded-full bg-[#3B82F6]/18 text-[#2563EB] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
            >
              <ArrowUpRight size={15} strokeWidth={2.4} />
            </Link>
          </div>
          <CategoryChart type="expense" label="Keluar" />
        </div>

        {/* Right 3 cols: Sumber Pemasukan Ring */}
        <div className="sm:col-span-1 lg:col-span-6 xl:col-span-3 surface-card-lg p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-text-main truncate">
                Sumber Pemasukan
              </h3>
              <p className="text-xs text-text-muted mt-0.5 truncate tabular-nums">
                {formatCompactRp(summary.income)}
              </p>
            </div>
            <Link
              to="/reports"
              aria-label="Detail pemasukan kategori"
              className="w-8 h-8 rounded-full bg-[#22C55E]/18 text-[#16A34A] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
            >
              <ArrowUpRight size={15} strokeWidth={2.4} />
            </Link>
          </div>
          <CategoryChart type="income" label="Masuk" />
        </div>
      </section>

      {/* ROW 3: 3-Column Bento Bottom (4 + 5 + 3 cols on xl) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch">
        {/* Left 4 cols: Warm Amber Heatmap + Asset Mix */}
        <div className="lg:col-span-6 xl:col-span-4 flex flex-col gap-3 sm:gap-4 h-full">
          <div className="surface-card-lg p-4 sm:p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-text-main">
                  Intensitas Transaksi
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  28 hari terakhir
                </p>
              </div>
              <div className="flex items-center gap-1 text-[10px] font-bold text-text-muted">
                <span>Sepi</span>
                {HEATMAP_TONES.map((cls, i) => (
                  <span
                    key={i}
                    className={`w-2.5 h-2.5 rounded-sm border ${cls}`}
                  />
                ))}
                <span>Ramai</span>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {activityCells.map((cell) => (
                <div
                  key={cell.key}
                  title={`${cell.label}: ${cell.count} transaksi`}
                  className={`h-8 rounded-lg border transition-transform hover:scale-105 ${HEATMAP_TONES[cell.level]}`}
                />
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-text-muted pt-1 border-t border-card-border/70">
              <span>
                Aktif{" "}
                <strong className="text-text-main">
                  {activityCells.filter((c) => c.count > 0).length}/28
                </strong>{" "}
                hari
              </span>
              <span>
                Total{" "}
                <strong className="text-text-main">
                  {activityCells.reduce((s, c) => s + c.count, 0)}
                </strong>{" "}
                transaksi
              </span>
            </div>
          </div>

          <div className="surface-card-lg p-4 sm:p-6 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-text-main">
                    Komposisi Aset
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                    Total nilai {formatCompactRp(summary.total_assets_val || 0)}
                  </p>
                </div>
                <Link
                  to="/assets"
                  aria-label="Kelola aset"
                  className="w-8 h-8 rounded-full bg-[#FEF08A] text-[#854D0E] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
                >
                  <ArrowUpRight size={15} strokeWidth={2.4} />
                </Link>
              </div>

              {/* Combined colorful allocation strip */}
              <div className="h-3.5 w-full rounded-full bg-card-alt overflow-hidden flex gap-0.5 p-0.5 border border-card-border">
                {marketShare > 0 && (
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#2563EB] transition-all duration-500"
                    style={{ width: `${Math.min(100, marketShare)}%` }}
                    title={`Pasar: ${marketShare.toFixed(1)}%`}
                  />
                )}
                {staticShare > 0 && (
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] to-[#16A34A] transition-all duration-500"
                    style={{ width: `${Math.min(100, staticShare)}%` }}
                    title={`Statis: ${staticShare.toFixed(1)}%`}
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#38BDF8]/30 bg-gradient-to-b from-[#F8FBFF] to-[#E0F2FE] px-3 py-2.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#2563EB] shrink-0" />
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1E3A8A] truncate">
                      Pasar ({summary.market_assets_count || 0})
                    </p>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-[#0F172A] tabular-nums truncate">
                    {formatCompactRp(summary.market_assets_val || 0)}
                  </p>
                  <p className="text-[10px] font-bold text-[#1D4ED8] mt-0.5">
                    {marketShare.toFixed(0)}% portofolio
                  </p>
                </div>

                <div className="rounded-2xl border border-[#34D399]/35 bg-gradient-to-b from-[#F5FCF8] to-[#D1FAE5] px-3 py-2.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" />
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#065F46] truncate">
                      Statis ({summary.static_assets_count || 0})
                    </p>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-[#0F172A] tabular-nums truncate">
                    {formatCompactRp(summary.static_assets_val || 0)}
                  </p>
                  <p className="text-[10px] font-bold text-[#047857] mt-0.5">
                    {staticShare.toFixed(0)}% portofolio
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-card-alt/80 border border-card-border px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Rasio Hutang / Aset
                </p>
                <p className="text-xs font-extrabold text-text-main tabular-nums">
                  {Number(summary.total_assets_val) > 0
                    ? `${((Number(summary.total_liabilities || 0) / Number(summary.total_assets_val)) * 100).toFixed(1)}%`
                    : "0%"}
                  {" "}•{" "}
                  <span className="text-text-muted font-semibold">
                    {formatCompactRp(summary.total_liabilities || 0)}
                  </span>
                </p>
              </div>
              <Link
                to="/assets"
                className="text-[11px] font-bold text-[#2563EB] hover:underline shrink-0"
              >
                Detail ›
              </Link>
            </div>
          </div>
        </div>

        {/* Center 5 cols: Recent Transactions (5 sessions, colorful category icons) */}
        <div className="lg:col-span-6 xl:col-span-5 surface-card-lg p-4 sm:p-6 flex flex-col">
          <div className="flex justify-between items-center mb-3.5 sm:mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-text-main">
                Riwayat Transaksi
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                {visibleTransactions.length} aktivitas terakhir
              </p>
            </div>
            <Link
              to="/transactions"
              className="inline-flex items-center gap-1 rounded-full bg-[#3B82F6]/15 px-3 py-1.5 text-[11px] font-bold text-[#2563EB] hover:bg-[#3B82F6]/25 transition-all"
            >
              Lihat semua
              <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="space-y-2.5 flex-1">
            {isLoading ? (
              <SkeletonRows count={4} />
            ) : transactions.length > 0 ? (
              visibleTransactions.map((t, idx) => (
                <TransactionItem
                  key={t.id || idx}
                  type={t.type}
                  description={t.description || t.category}
                  category={t.category}
                  walletName={t.wallet_name}
                  date={
                    t.date
                      ? new Date(t.date).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                        })
                      : ""
                  }
                  amount={t.amount}
                />
              ))
            ) : (
              <p className="text-xs text-text-muted text-center py-6">
                Belum ada transaksi.
              </p>
            )}
          </div>
        </div>

        {/* Right 3 cols: Active Wallets + Colorful Quick Actions */}
        <div className="lg:col-span-12 xl:col-span-3 flex flex-col gap-3 sm:gap-4">
          <div className="surface-card-lg p-4 sm:p-5 flex-1">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-text-main">
                  Dompet Aktif
                </h3>
                <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                  {formatCompactRp(summary.cash_balance)}
                </p>
              </div>
              <Link
                to="/settings"
                aria-label="Kelola dompet"
                className="w-8 h-8 rounded-full bg-[#F58220]/18 text-[#EA580C] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
              >
                <ArrowUpRight size={15} strokeWidth={2.4} />
              </Link>
            </div>
            <WalletGrid manage={false} compact />
          </div>

          <div className="surface-card-lg p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted mb-3">
              Akses Cepat
            </p>
            <div className="grid grid-cols-4 xl:grid-cols-2 gap-2">
              {quickActions.map((a) => (
                <Link
                  key={a.key}
                  to={a.to}
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-card-alt border border-card-border py-2.5 px-2 hover:border-brand/40 hover:-translate-y-0.5 transition-all"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full shadow-xs ${a.tone} group-hover:scale-110 transition-transform`}
                  >
                    <a.Icon size={15} />
                  </span>
                  <span className="text-[11px] font-bold text-text-soft truncate">
                    {a.label}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
