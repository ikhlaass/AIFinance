import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import TrendChart from "../components/TrendChart";
import CategoryChart from "../components/CategoryChart";
import TransactionItem from "../components/TransactionItem";
import WalletGrid from "../components/WalletGrid";
import { SkeletonStatRow, SkeletonRows } from "../components/Skeleton";
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Wallet,
  ArrowUpRight,
  Receipt,
  Briefcase,
  HandCoins,
  PieChart,
} from "lucide-react";

const DASHBOARD_CACHE_TTL_MS = 60 * 1000;
const DASHBOARD_TX_LIMIT = 8;
const DASHBOARD_TX_RECENT_DAYS = 30;
const dashboardCache = {
  summary: null,
  transactions: null,
  summaryFetchedAt: 0,
  transactionsFetchedAt: 0,
};

const Dashboard = () => {
  const [summary, setSummary] = useState({
    income: 0,
    expense: 0,
    net_cash_flow: 0,
    net_worth: 0,
    total_assets_val: 0,
    cash_balance: 0,
    market_assets_val: 0,
    static_assets_val: 0,
    market_assets_count: 0,
    static_assets_count: 0,
  });
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const formatRp = (num) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    })
      .format(Math.round(Number(num) || 0))
      .replace("IDR", "Rp");
  };

  const marketShare =
    Number(summary.market_assets_val || 0) +
      Number(summary.static_assets_val || 0) >
    0
      ? (Number(summary.market_assets_val || 0) /
          (Number(summary.market_assets_val || 0) +
            Number(summary.static_assets_val || 0))) *
        100
      : 0;
  const staticShare =
    Number(summary.market_assets_val || 0) +
      Number(summary.static_assets_val || 0) >
    0
      ? (Number(summary.static_assets_val || 0) /
          (Number(summary.market_assets_val || 0) +
            Number(summary.static_assets_val || 0))) *
        100
      : 0;

  useEffect(() => {
    let isMounted = true;

    const hydrateFromCache = () => {
      const now = Date.now();
      const hasFreshSummary =
        dashboardCache.summary &&
        now - dashboardCache.summaryFetchedAt < DASHBOARD_CACHE_TTL_MS;
      const hasFreshTransactions =
        Array.isArray(dashboardCache.transactions) &&
        now - dashboardCache.transactionsFetchedAt < DASHBOARD_CACHE_TTL_MS;

      if (!hasFreshSummary && !hasFreshTransactions) return false;

      if (hasFreshSummary && isMounted) {
        setSummary(dashboardCache.summary);
      }
      if (hasFreshTransactions && isMounted) {
        setTransactions(dashboardCache.transactions);
      }
      if (isMounted) {
        setIsLoading(false);
      }
      return true;
    };

    const fetchData = async ({ force = false } = {}) => {
      try {
        const now = Date.now();
        const shouldFetchSummary =
          force ||
          !dashboardCache.summary ||
          now - dashboardCache.summaryFetchedAt >= DASHBOARD_CACHE_TTL_MS;
        const shouldFetchTransactions =
          force ||
          !Array.isArray(dashboardCache.transactions) ||
          now - dashboardCache.transactionsFetchedAt >= DASHBOARD_CACHE_TTL_MS;

        const [summaryRes, transRes] = await Promise.all([
          shouldFetchSummary
            ? fetch("/api/dashboard/summary").then((res) => res.json())
            : Promise.resolve(dashboardCache.summary),
          shouldFetchTransactions
            ? fetch(`/api/transactions?limit=${DASHBOARD_TX_LIMIT}`).then(
                (res) => res.json(),
              )
            : Promise.resolve(dashboardCache.transactions),
        ]);

        if (!isMounted) return;

        if (summaryRes && !summaryRes.error) {
          setSummary(summaryRes);
          dashboardCache.summary = summaryRes;
          dashboardCache.summaryFetchedAt = Date.now();
        }
        if (Array.isArray(transRes)) {
          setTransactions(transRes);
          dashboardCache.transactions = transRes;
          dashboardCache.transactionsFetchedAt = Date.now();
        }
      } catch (error) {
        console.error("Dashboard API Error:", error.message);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    const hasCache = hydrateFromCache();
    fetchData({ force: !hasCache });

    const handlePortfolioChanged = () => {
      fetchData({ force: true });
    };

    document.addEventListener("portfolio-changed", handlePortfolioChanged);
    return () => {
      isMounted = false;
      document.removeEventListener("portfolio-changed", handlePortfolioChanged);
    };
  }, []);

  const visibleTransactions = useMemo(() => {
    const cutoff = Date.now() - DASHBOARD_TX_RECENT_DAYS * 24 * 60 * 60 * 1000;
    return transactions
      .filter((t) => {
        const txDate = new Date(
          t.date || t.transaction_date || t.created_at || t.createdAt,
        );
        return !Number.isNaN(txDate.getTime()) && txDate.getTime() >= cutoff;
      })
      .slice(0, DASHBOARD_TX_LIMIT);
  }, [transactions]);

  const cashflowCards = [
    {
      key: "income",
      title: "Pemasukan",
      value: formatRp(summary.income),
      Icon: TrendingUp,
      tone: "bg-emerald-500/10 text-emerald-500",
      valueTone: "text-emerald-500",
    },
    {
      key: "expense",
      title: "Pengeluaran",
      value: formatRp(summary.expense),
      Icon: TrendingDown,
      tone: "bg-rose-500/10 text-rose-500",
      valueTone: "text-rose-500",
    },
    {
      key: "investment",
      title: "Investasi",
      value: formatRp(summary.total_assets_val || 0),
      Icon: PiggyBank,
      tone: "brand-gradient-soft text-brand",
      valueTone: "text-brand",
    },
    {
      key: "net-cash-flow",
      title: "Net Cash Flow",
      value: formatRp(summary.net_cash_flow),
      Icon: Wallet,
      tone:
        summary.net_cash_flow >= 0
          ? "bg-emerald-500/10 text-emerald-500"
          : "bg-rose-500/10 text-rose-500",
      valueTone:
        summary.net_cash_flow >= 0 ? "text-emerald-500" : "text-rose-500",
      footer: summary.net_cash_flow >= 0 ? "Surplus" : "Defisit",
      footerTone:
        summary.net_cash_flow >= 0 ? "text-emerald-500" : "text-rose-500",
    },
  ];

  const quickActions = [
    { key: "tx", label: "Transaksi", to: "/transactions", Icon: Receipt },
    { key: "assets", label: "Aset", to: "/assets", Icon: Briefcase },
    { key: "debts", label: "Hutang", to: "/debts", Icon: HandCoins },
    { key: "reports", label: "Laporan", to: "/reports", Icon: PieChart },
  ];

  return (
    <div className="mx-auto max-w-[1600px] space-y-8 pb-20 animate-in fade-in duration-700">
      {/* Hero balance card */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5">
        <div className="relative overflow-hidden rounded-3xl md:rounded-[1.75rem] brand-gradient p-5 sm:p-7 md:p-9 text-white shadow-[0_24px_60px_-20px_rgba(79,70,229,0.7)]">
          <div className="absolute -top-16 -right-10 w-64 h-64 rounded-full bg-white/15 blur-3xl animate-float-slow" />
          <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-cyan-300/20 blur-3xl" />
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.28em] text-white/80">
                Total Kekayaan Bersih
              </p>
              <span className="flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-2.5 sm:px-3 py-1 sm:py-1.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                Live
              </span>
            </div>
            {isLoading ? (
              <div className="mt-3 sm:mt-4 h-12 w-64 max-w-full rounded-xl bg-white/20 animate-pulse" />
            ) : (
              <h2 className="mt-3 sm:mt-4 text-3xl sm:text-4xl md:text-6xl font-black tracking-tighter tabular-nums whitespace-nowrap truncate">
                {formatRp(summary.net_worth)}
              </h2>
            )}
            <p className="mt-1.5 sm:mt-2 text-xs font-medium text-white/70">
              Cash + Nilai Aset Produktif
            </p>

            <div className="mt-5 sm:mt-7 h-px w-full bg-white/20" />
            <div className="mt-4 sm:mt-5 grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">
                  Saldo Dompet
                </p>
                <p className="mt-1 text-base sm:text-lg md:text-xl font-black tabular-nums whitespace-nowrap truncate">
                  {formatRp(summary.cash_balance)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">
                  Total Aset
                </p>
                <p className="mt-1 text-base sm:text-lg md:text-xl font-black tabular-nums whitespace-nowrap truncate">
                  {formatRp(summary.total_assets_val || 0)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick actions */}
        <div className="surface-card-lg p-5 sm:p-6 flex flex-col">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-text-muted">
            Akses Cepat
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 flex-1">
            {quickActions.map((a) => (
              <Link
                key={a.key}
                to={a.to}
                className="group flex flex-col items-center justify-center gap-2 sm:gap-2.5 rounded-2xl bg-card-alt border border-card-border py-4 sm:py-5 hover:border-brand/40 hover:-translate-y-0.5 transition-all"
              >
                <span className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl brand-gradient-soft text-brand group-hover:scale-110 transition-transform">
                  <a.Icon size={18} className="sm:w-5 sm:h-5" />
                </span>
                <span className="text-xs font-bold text-text-soft">
                  {a.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Cash flow stat cards */}
      <section className="space-y-4">
        <h2 className="text-xs sm:text-sm font-black text-text-main uppercase tracking-widest flex items-center gap-2.5 sm:gap-3">
          <span className="w-1.5 h-4 rounded-full brand-gradient" />
          Ringkasan Cash Flow —{" "}
          {new Date().toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric",
          })}
        </h2>
        {isLoading ? (
          <SkeletonStatRow count={4} />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 md:gap-5">
            {cashflowCards.map((card) => (
              <article
                key={card.key}
                className="surface-card p-3 sm:p-4 md:p-5 flex flex-col xl:flex-row items-start xl:items-center gap-2.5 sm:gap-3 md:gap-4"
              >
                <div
                  className={`h-9 w-9 sm:h-10 sm:w-10 md:h-12 md:w-12 shrink-0 rounded-xl sm:rounded-2xl flex items-center justify-center ${card.tone}`}
                >
                  <card.Icon size={16} className="sm:w-4 sm:h-4 md:w-5 md:h-5" />
                </div>
                <div className="min-w-0 w-full">
                  <p className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.14em] text-text-muted truncate">
                    {card.title}
                  </p>
                  <p
                    className={`mt-1 text-xs sm:text-sm md:text-[1.18rem] font-black leading-tight tracking-tight tabular-nums whitespace-nowrap truncate ${card.valueTone || "text-text-main"}`}
                    title={card.value}
                  >
                    {card.value}
                  </p>
                  {card.footer ? (
                    <p
                      className={`mt-1 text-[8px] sm:text-[9px] md:text-[10px] font-bold uppercase tracking-wide truncate ${card.footerTone || "text-text-muted"}`}
                    >
                      {card.footer}
                    </p>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Wallets */}
      <section className="space-y-4">
        <h2 className="text-sm font-black text-text-main uppercase tracking-widest flex items-center gap-3">
          <span className="w-1.5 h-4 rounded-full brand-gradient" />
          Saldo Dompet
        </h2>
        <WalletGrid manage={false} />
      </section>

      {/* Asset breakdown */}
      <section className="space-y-4">
        <h2 className="text-sm font-black text-text-main uppercase tracking-widest flex items-center gap-3">
          <span className="w-1.5 h-4 rounded-full brand-gradient" />
          Komposisi Aset
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="surface-card p-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 brand-gradient-soft rounded-full blur-2xl -mr-10 -mt-10" />
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-brand mb-2 relative z-10">
              Aset Pasar
            </p>
            <h3 className="text-2xl font-black text-text-main mb-2 tabular-nums relative z-10">
              {formatRp(summary.market_assets_val || 0)}
            </h3>
            <div className="h-1.5 w-full rounded-full bg-card-alt overflow-hidden relative z-10">
              <div
                className="h-full rounded-full brand-gradient"
                style={{ width: `${Math.min(100, marketShare)}%` }}
              />
            </div>
            <p className="text-xs text-text-muted mt-2 relative z-10">
              {summary.market_assets_count || 0} aset dinamis •{" "}
              {marketShare.toFixed(1)}% dari aset terpantau
            </p>
          </div>
          <div className="surface-card p-6">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted mb-2">
              Aset Kontrak / Statis
            </p>
            <h3 className="text-2xl font-black text-text-main mb-2 tabular-nums">
              {formatRp(summary.static_assets_val || 0)}
            </h3>
            <div className="h-1.5 w-full rounded-full bg-card-alt overflow-hidden">
              <div
                className="h-full rounded-full bg-text-soft/50"
                style={{ width: `${Math.min(100, staticShare)}%` }}
              />
            </div>
            <p className="text-xs text-text-muted mt-2">
              {summary.static_assets_count || 0} aset stabil •{" "}
              {staticShare.toFixed(1)}% dari aset terpantau
            </p>
          </div>
        </div>
      </section>

      <section className="surface-card-lg p-6 md:p-8">
        <h3 className="text-sm font-black text-text-main mb-6 uppercase tracking-widest flex items-center gap-3">
          <span className="w-1.5 h-4 rounded-full brand-gradient" />
          Tren Pengeluaran (30 Hari Terakhir)
        </h3>
        <TrendChart />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card-lg p-6 md:p-8">
          <h3 className="text-sm font-black text-text-main mb-8 uppercase tracking-widest flex items-center gap-3">
            <span className="w-1.5 h-4 rounded-full bg-danger" />
            Pengeluaran per Kategori
          </h3>
          <CategoryChart type="expense" label="Pengeluaran" />
          <div className="mt-8 flex justify-between items-center text-xs">
            <span className="text-text-muted font-bold uppercase tracking-widest">
              Pengeluaran
            </span>
            <span className="text-danger font-black text-lg tabular-nums">
              {formatRp(summary.expense)}
            </span>
          </div>
        </section>

        <section className="surface-card-lg p-6 md:p-8">
          <h3 className="text-sm font-black text-text-main mb-8 uppercase tracking-widest flex items-center gap-3">
            <span className="w-1.5 h-4 rounded-full bg-success" />
            Pemasukan per Kategori
          </h3>
          <CategoryChart type="income" label="Pemasukan" />
          <div className="mt-8 flex justify-between items-center text-xs">
            <span className="text-text-muted font-bold uppercase tracking-widest">
              Pemasukan
            </span>
            <span className="text-success font-black text-lg tabular-nums">
              {formatRp(summary.income)}
            </span>
          </div>
        </section>
      </div>

      <section className="surface-card-lg p-6 md:p-8">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-sm font-black text-text-main uppercase tracking-widest flex items-center gap-3">
            <span className="w-1.5 h-4 rounded-full brand-gradient" />
            Transaksi Terbaru
          </h3>
          <Link
            to="/transactions"
            className="flex items-center gap-1 rounded-full brand-gradient-soft px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-brand hover:brightness-105 transition-all"
          >
            Lihat semua
            <ArrowUpRight size={13} />
          </Link>
        </div>
        <div className="space-y-3 md:space-y-4">
          {isLoading ? (
            <SkeletonRows count={4} />
          ) : transactions.length > 0 ? (
            visibleTransactions.map((t, idx) => (
              <TransactionItem
                key={t.id || idx}
                type={t.type}
                description={t.description || t.category}
                date={new Date(t.date).toLocaleDateString()}
                amount={formatRp(t.amount).replace("Rp", "")}
              />
            ))
          ) : (
            <p className="text-xs text-text-muted text-center py-4">
              Belum ada transaksi.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
