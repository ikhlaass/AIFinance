import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { SkeletonRows } from "../components/Skeleton";
import { formatRp } from "../lib/format";
import {
  Search,
  Filter,
  Trash2,
  Calendar,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  MoreVertical,
  ChevronDown,
  Edit,
  Wallet,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const getCategoryIconStyle = (type, category) => {
  if (type === "income") {
    return {
      circle: "bg-[#22C55E] text-white",
      pill: "bg-[#22C55E]/14 text-[#15803D]",
    };
  }
  const cat = String(category || "").toLowerCase();
  if (cat.includes("makan") || cat.includes("kopi") || cat.includes("food")) {
    return {
      circle: "bg-[#F58220] text-white",
      pill: "bg-[#F58220]/14 text-[#C25313]",
    };
  }
  if (cat.includes("transport") || cat.includes("bensin") || cat.includes("parkir")) {
    return {
      circle: "bg-[#3B82F6] text-white",
      pill: "bg-[#3B82F6]/14 text-[#1D4ED8]",
    };
  }
  if (cat.includes("belanja") || cat.includes("shop")) {
    return {
      circle: "bg-[#EC4899] text-white",
      pill: "bg-[#EC4899]/14 text-[#BE185D]",
    };
  }
  if (cat.includes("tagihan") || cat.includes("listrik") || cat.includes("cicilan")) {
    return {
      circle: "bg-[#F59E0B] text-white",
      pill: "bg-[#F59E0B]/16 text-[#B45309]",
    };
  }
  if (cat.includes("invest")) {
    return {
      circle: "bg-[#06B6D4] text-white",
      pill: "bg-[#06B6D4]/15 text-[#0E7490]",
    };
  }
  if (cat.includes("hiburan")) {
    return {
      circle: "bg-[#10B981] text-white",
      pill: "bg-[#10B981]/14 text-[#047857]",
    };
  }
  if (cat.includes("kesehatan")) {
    return {
      circle: "bg-[#0EA5E9] text-white",
      pill: "bg-[#0EA5E9]/14 text-[#0369A1]",
    };
  }
  return {
    circle: "bg-[#FB7185] text-white",
    pill: "bg-[#FB7185]/15 text-[#BE123C]",
  };
};

const Transactions = () => {
  const [transactions, setTransactions] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const RECENT_TRANSACTIONS_LIMIT = 30;
  const MAX_TRANSACTIONS_LIMIT = 500;

  // Dropdown States
  const [activeDropdown, setActiveDropdown] = useState(null);
  const dropdownRef = useRef(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterWallet, setFilterWallet] = useState("");
  const [dateFilter, setDateFilter] = useState("Semua Waktu");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const getRelativeDates = useCallback((filterName) => {
    const today = new Date();
    const getLocalYMD = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    let start = "";
    let end = "";

    if (filterName === "Hari Ini") {
      start = end = getLocalYMD(today);
    } else if (filterName === "Minggu Ini") {
      const day = today.getDay();
      const startObj = new Date(today);
      startObj.setDate(today.getDate() - day);
      const endObj = new Date(startObj);
      endObj.setDate(startObj.getDate() + 6);
      start = getLocalYMD(startObj);
      end = getLocalYMD(endObj);
    } else if (filterName === "Bulan Ini") {
      const y = today.getFullYear();
      const m = today.getMonth();
      start = getLocalYMD(new Date(y, m, 1));
      end = getLocalYMD(new Date(y, m + 1, 0));
    }

    return { start, end };
  }, []);

  const fetchTransactions = useCallback(async () => {
    setIsLoading(true);
    try {
      const limit = showAllTransactions
        ? MAX_TRANSACTIONS_LIMIT
        : RECENT_TRANSACTIONS_LIMIT;
      const params = { limit };
      if (filterType) params.type = filterType;
      if (filterWallet) params.wallet_id = filterWallet;

      if (dateFilter !== "Semua Waktu" && dateFilter !== "Custom") {
        const { start, end } = getRelativeDates(dateFilter);
        params.start_date = start;
        params.end_date = end;
      } else if (dateFilter === "Custom" && customStart && customEnd) {
        params.start_date = customStart;
        params.end_date = customEnd;
      }

      const query = new URLSearchParams(params).toString();
      const res = await fetch(`/api/transactions${query ? `?${query}` : ""}`);
      if (!res.ok) throw new Error("Failed to fetch transactions");
      const data = await res.json();
      setTransactions(Array.isArray(data) ? data : []);
    } catch {
      console.error("Failed to fetch transactions");
    } finally {
      setIsLoading(false);
    }
  }, [
    showAllTransactions,
    filterType,
    filterWallet,
    dateFilter,
    customStart,
    customEnd,
    getRelativeDates,
  ]);

  useEffect(() => {
    fetch("/api/wallets")
      .then((res) => res.json())
      .then((data) => setWallets(Array.isArray(data) ? data : []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTransactions();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchTransactions]);

  useEffect(() => {
    const handlePortfolioChanged = () => fetchTransactions();
    document.addEventListener("portfolio-changed", handlePortfolioChanged);
    return () =>
      document.removeEventListener("portfolio-changed", handlePortfolioChanged);
  }, [fetchTransactions]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const exportCSV = useCallback(() => {
    if (transactions.length === 0) return alert("Tidak ada data");
    let csvContent =
      "data:text/csv;charset=utf-8,Tanggal,Deskripsi,Kategori,Tipe,Dompet,Nominal\n";
    transactions.forEach((t) => {
      csvContent += `"${t.date}","${t.description}","${t.category}","${t.type}","${t.wallet_name}","${t.amount}"\r\n`;
    });
    const link = document.createElement("a");
    link.href = encodeURI(csvContent);
    link.download = `Export_${new Date().getTime()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [transactions]);

  useEffect(() => {
    const handleExport = () => exportCSV();
    document.addEventListener("export-csv", handleExport);
    return () => document.removeEventListener("export-csv", handleExport);
  }, [exportCSV]);

  const handleDelete = async (id) => {
    if (!window.confirm("Yakin ingin menghapus transaksi ini?")) return;
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus transaksi");
      setActiveDropdown(null);
      fetchTransactions();
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch {
      alert("Gagal menghapus transaksi");
    }
  };

  const handleEdit = (transaction) => {
    setActiveDropdown(null);
    document.dispatchEvent(
      new CustomEvent("edit-transaction", { detail: transaction }),
    );
  };

  const searchFiltered = useMemo(() => {
    if (!searchQuery) return transactions;
    const q = searchQuery.toLowerCase();
    return transactions.filter(
      (t) =>
        (t.description || "").toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q) ||
        (t.wallet_name || "").toLowerCase().includes(q),
    );
  }, [transactions, searchQuery]);

  const summary = useMemo(() => {
    return searchFiltered.reduce(
      (acc, t) => {
        const amt = parseFloat(t.amount) || 0;
        if (t.type === "income") acc.income += amt;
        else acc.expense += amt;
        return acc;
      },
      { income: 0, expense: 0 },
    );
  }, [searchFiltered]);

  const groupedEntries = useMemo(() => {
    const groups = searchFiltered.reduce((acc, t) => {
      const d = new Date(t.date);
      const day = d.toLocaleDateString("id-ID", { weekday: "long" });
      const rest = d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const dateStr = `${day.charAt(0).toUpperCase() + day.slice(1)}, ${rest}`;

      if (!acc[dateStr]) acc[dateStr] = { date: dateStr, total: 0, items: [] };
      acc[dateStr].items.push(t);
      acc[dateStr].total +=
        t.type === "income" ? parseFloat(t.amount) : -parseFloat(t.amount);
      return acc;
    }, {});
    return Object.values(groups);
  }, [searchFiltered]);

  const selectedWallet = wallets.find(
    (w) => String(w.id) === String(filterWallet),
  );
  const selectedWalletName = selectedWallet?.name || "Semua Dompet";
  const mobileWalletLabel = selectedWallet?.name || "Dompet";

  const selectedTypeLabel =
    filterType === "income"
      ? "Pemasukan"
      : filterType === "expense"
        ? "Pengeluaran"
        : "Semua Tipe";
  const mobileTypeLabel =
    filterType === "income"
      ? "Masuk"
      : filterType === "expense"
        ? "Keluar"
        : "Tipe";
  const mobileDateLabel = dateFilter === "Semua Waktu" ? "Waktu" : dateFilter;

  const activeChips = [
    filterType ? `Tipe: ${selectedTypeLabel}` : null,
    filterWallet ? `Dompet: ${selectedWalletName}` : null,
    dateFilter !== "Semua Waktu" ? `Tanggal: ${dateFilter}` : null,
    searchQuery ? `Cari: ${searchQuery}` : null,
  ].filter(Boolean);

  const netFiltered = summary.income - summary.expense;

  const FilterButton = ({ id, icon: Icon, shortLabel, fullLabel, isActive }) => (
    <button
      type="button"
      onClick={() => setActiveDropdown(activeDropdown === id ? null : id)}
      className={cn(
        "w-full flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border transition-all text-xs font-bold cursor-pointer",
        isActive
          ? "border-[#D96B27] bg-[#FDECE1] text-[#C25313]"
          : activeDropdown === id
            ? "border-[#3B6EC2] text-[#3B6EC2] bg-[#3B6EC2]/10"
            : "border-card-border bg-card-alt/80 text-text-soft hover:text-text-main",
      )}
    >
      <Icon
        size={12}
        className={cn("shrink-0", isActive ? "text-[#D96B27]" : "text-text-muted")}
      />
      <span className="text-[11px] sm:text-xs truncate">
        <span className="inline sm:hidden">{shortLabel}</span>
        <span className="hidden sm:inline">{fullLabel}</span>
      </span>
      <ChevronDown
        size={11}
        className={cn(
          "shrink-0 opacity-70 transition-transform duration-200",
          activeDropdown === id && "rotate-180",
        )}
      />
    </button>
  );

  return (
    <div
      className="space-y-4 sm:space-y-5 pb-24 animate-in fade-in duration-500 font-sans w-full max-w-full overflow-x-hidden"
      ref={dropdownRef}
    >
      {/* Bento KPI Summary Strip (Hero Butter-Yellow + Sky Blue In + Blush Rose Out) */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 items-stretch">
        {/* Hero Net Cash Flow Filtered */}
        <article className="col-span-2 lg:col-span-1 bento-hero-card relative overflow-hidden rounded-[1.35rem] p-4 sm:p-5 flex flex-col justify-between min-h-[126px] sm:min-h-[142px]">
          <div className="pointer-events-none absolute -top-6 -right-4 w-28 h-28 rounded-full bg-white/45 blur-xl" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] bento-hero-muted">
              Net Cash Flow Terfilter
            </p>
            <span className="bento-hero-arrow w-8 h-8 rounded-full flex items-center justify-center shrink-0">
              <Wallet size={14} />
            </span>
          </div>

          <div className="relative z-10 my-1.5">
            <h2
              className="text-2xl sm:text-[1.65rem] font-extrabold tracking-tight tabular-nums whitespace-nowrap truncate"
              title={formatRp(netFiltered)}
            >
              {netFiltered >= 0 ? "+" : ""}
              {formatRp(netFiltered)}
            </h2>
          </div>

          <div className="relative z-10 flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center rounded-full bg-[#22C55E] text-white px-2.5 py-0.5 text-[10px] font-bold">
              {searchFiltered.length} transaksi
            </span>
            {activeChips.length > 0 && (
              <span className="bento-hero-pill inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                Terfilter
              </span>
            )}
          </div>
        </article>

        {/* Pemasukan Card (Sky Blue Gradient Wash) */}
        <article className="col-span-1 rounded-[1.35rem] border border-[#38BDF8]/30 bg-gradient-to-b from-[#FAF9F6] via-[#F2F9FF] to-[#DBEAFE] p-3.5 sm:p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[142px] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#0369A1]">
              Total Masuk
            </p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#38BDF8] text-white flex items-center justify-center shrink-0 shadow-xs">
              <TrendingUp size={14} />
            </span>
          </div>

          <p
            className="text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate my-1"
            title={formatRp(summary.income)}
          >
            {formatRp(summary.income)}
          </p>

          <span className="inline-flex w-fit items-center rounded-full bg-[#38BDF8]/20 text-[#0369A1] px-2.5 py-0.5 text-[10px] font-bold">
            Income
          </span>
        </article>

        {/* Pengeluaran Card (Blush Rose Gradient Wash) */}
        <article className="col-span-1 rounded-[1.35rem] border border-[#F472B6]/30 bg-gradient-to-b from-[#FAF9F6] via-[#FFF6FA] to-[#FCE7F3] p-3.5 sm:p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[142px] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#9D174D]">
              Total Keluar
            </p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#EC4899] text-white flex items-center justify-center shrink-0 shadow-xs">
              <TrendingDown size={14} />
            </span>
          </div>

          <p
            className="text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate my-1"
            title={formatRp(summary.expense)}
          >
            {formatRp(summary.expense)}
          </p>

          <span className="inline-flex w-fit items-center rounded-full bg-[#EC4899]/20 text-[#9D174D] px-2.5 py-0.5 text-[10px] font-bold">
            Expense
          </span>
        </article>
      </section>

      {/* Floating Bento Filter Pill Bar */}
      <section className="sticky top-2 z-30 bg-card/95 backdrop-blur-xl border border-card-border rounded-3xl md:rounded-full p-2 sm:p-2.5 flex flex-col md:flex-row md:items-center gap-2 sm:gap-3 shadow-[var(--shadow-card)] w-full max-w-full min-w-0">
        <div className="flex-1 flex items-center gap-2.5 px-3 sm:px-4 h-9 border-b md:border-b-0 md:border-r border-card-border min-w-0">
          <Search size={15} className="text-[#D96B27] shrink-0" />
          <input
            type="text"
            placeholder="Cari deskripsi, kategori, atau dompet..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent border-none text-text-main placeholder-text-muted text-xs sm:text-sm outline-none font-semibold"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-text-muted hover:text-text-main text-xs font-bold p-1 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2 px-0.5 sm:px-1 relative w-full sm:w-auto">
          <div className="relative min-w-0">
            <FilterButton
              id="type"
              icon={Filter}
              shortLabel={mobileTypeLabel}
              fullLabel={selectedTypeLabel}
              isActive={!!filterType}
            />
            {activeDropdown === "type" && (
              <div className="absolute top-full left-0 mt-2 w-44 sm:w-48 bg-card border border-card-border shadow-xl rounded-2xl z-50 p-1.5 animate-in slide-in-from-top-2">
                {[
                  { id: "", label: "Semua Tipe" },
                  { id: "income", label: "Pemasukan" },
                  { id: "expense", label: "Pengeluaran" },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setFilterType(t.id);
                      setActiveDropdown(null);
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-between cursor-pointer",
                      filterType === t.id
                        ? "bg-[#D96B27] text-white"
                        : "text-text-main hover:bg-card-alt",
                    )}
                  >
                    <span>{t.label}</span>
                    {filterType === t.id && <span className="text-[10px]">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative min-w-0">
            <FilterButton
              id="wallet"
              icon={CreditCard}
              shortLabel={mobileWalletLabel}
              fullLabel={selectedWalletName}
              isActive={!!filterWallet}
            />
            {activeDropdown === "wallet" && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 mt-2 w-52 sm:w-56 max-h-60 overflow-y-auto bg-card border border-card-border shadow-xl rounded-2xl z-50 p-1.5 animate-in slide-in-from-top-2">
                <button
                  onClick={() => {
                    setFilterWallet("");
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-between cursor-pointer",
                    !filterWallet
                      ? "bg-[#D96B27] text-white"
                      : "text-text-main hover:bg-card-alt",
                  )}
                >
                  <span>Semua Dompet</span>
                  {!filterWallet && <span className="text-[10px]">✓</span>}
                </button>
                {wallets.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => {
                      setFilterWallet(w.id);
                      setActiveDropdown(null);
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-between truncate cursor-pointer",
                      String(filterWallet) === String(w.id)
                        ? "bg-[#D96B27] text-white"
                        : "text-text-main hover:bg-card-alt",
                    )}
                  >
                    <span className="truncate">{w.name}</span>
                    {String(filterWallet) === String(w.id) && (
                      <span className="text-[10px] shrink-0 ml-1">✓</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative min-w-0">
            <FilterButton
              id="date"
              icon={Calendar}
              shortLabel={mobileDateLabel}
              fullLabel={dateFilter}
              isActive={dateFilter !== "Semua Waktu"}
            />
            {activeDropdown === "date" && (
              <div className="absolute top-full right-0 md:left-0 mt-2 w-56 sm:w-60 bg-card border border-card-border shadow-xl rounded-2xl z-50 p-2 animate-in slide-in-from-top-2">
                {["Semua Waktu", "Hari Ini", "Minggu Ini", "Bulan Ini", "Custom"].map(
                  (d, i) => (
                    <div key={i}>
                      <button
                        onClick={() => {
                          setDateFilter(d);
                          if (d !== "Custom") setActiveDropdown(null);
                        }}
                        className={cn(
                          "w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-between cursor-pointer",
                          dateFilter === d
                            ? "bg-[#D96B27] text-white"
                            : "text-text-main hover:bg-card-alt",
                        )}
                      >
                        <span>{d}</span>
                        {dateFilter === d && <span className="text-[10px]">✓</span>}
                      </button>
                      {d === "Custom" && dateFilter === "Custom" && (
                        <div className="mt-2 p-2.5 space-y-2.5 bg-card-alt rounded-xl border border-card-border">
                          <div>
                            <label className="text-[10px] font-bold text-text-muted mb-1 block">
                              Dari:
                            </label>
                            <input
                              type="date"
                              value={customStart}
                              onChange={(e) => setCustomStart(e.target.value)}
                              className="w-full bg-card border border-card-border text-xs font-bold rounded-lg px-2.5 py-1.5 outline-none text-text-main focus:border-brand"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-text-muted mb-1 block">
                              Sampai:
                            </label>
                            <input
                              type="date"
                              value={customEnd}
                              onChange={(e) => setCustomEnd(e.target.value)}
                              className="w-full bg-card border border-card-border text-xs font-bold rounded-lg px-2.5 py-1.5 outline-none text-text-main focus:border-brand"
                            />
                          </div>
                          <button
                            onClick={() => setActiveDropdown(null)}
                            className="w-full bg-[#3B6EC2] hover:bg-[#325FA9] text-white text-xs py-2 rounded-lg font-bold uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            Terapkan
                          </button>
                        </div>
                      )}
                    </div>
                  ),
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Selected Filters Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          {activeChips.map((chip, idx) => (
            <span
              key={idx}
              className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#FDECE1] text-[#C25313] border border-[#D96B27]/20"
            >
              {chip}
            </span>
          ))}
          <button
            onClick={() => {
              setFilterType("");
              setFilterWallet("");
              setDateFilter("Semua Waktu");
              setCustomStart("");
              setCustomEnd("");
              setSearchQuery("");
            }}
            className="text-[10px] font-bold text-rose-600 hover:text-rose-700 px-2 py-1 underline decoration-rose-500/30 cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      )}

      {/* Transactions Grouped Bento List */}
      <section className="space-y-4">
        {isLoading ? (
          <SkeletonRows count={5} />
        ) : groupedEntries.length === 0 ? (
          <div className="surface-card-lg flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-full bg-card-alt flex items-center justify-center mb-3">
              <Search size={22} className="text-text-muted" />
            </div>
            <p className="text-sm font-bold text-text-main">
              Tidak ada transaksi ditemukan
            </p>
            <p className="text-xs text-text-muted mt-1">
              Coba ubah filter pencarian atau periode tanggal.
            </p>
          </div>
        ) : (
          groupedEntries.map((group, index) => (
            <div
              key={index}
              className="surface-card-lg p-3.5 sm:p-5 space-y-2.5"
            >
              {/* Date Group Header */}
              <div className="flex items-center justify-between gap-3 px-1 pb-1 border-b border-card-border/70">
                <h3 className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-text-soft truncate">
                  {group.date}
                </h3>
                <span
                  className={cn(
                    "text-[11px] sm:text-xs font-extrabold tabular-nums px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0",
                    group.total > 0
                      ? "bg-[#22C55E]/15 text-[#15803D]"
                      : group.total < 0
                        ? "bg-[#EC4899]/15 text-[#BE185D]"
                        : "bg-card-alt text-text-muted",
                  )}
                >
                  {group.total > 0 ? "+" : ""}
                  {formatRp(group.total)}
                </span>
              </div>

              {/* Colorful Transaction Rows */}
              <div className="space-y-2">
                {group.items.map((t) => {
                  const isIncome = t.type === "income";
                  const style = getCategoryIconStyle(t.type, t.category);
                  return (
                    <div
                      key={t.id}
                      className="group relative flex items-center gap-2.5 sm:gap-3.5 p-2.5 sm:p-3.5 bg-card-alt/65 hover:bg-card-alt border border-card-border rounded-2xl transition-all"
                    >
                      <div
                        className={cn(
                          "w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 shadow-xs",
                          style.circle,
                        )}
                      >
                        {isIncome ? (
                          <ArrowUpRight size={16} strokeWidth={2.6} />
                        ) : (
                          <ArrowDownRight size={16} strokeWidth={2.6} />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4
                          className="text-xs sm:text-sm font-bold text-text-main truncate mb-1"
                          title={t.description || "Tanpa deskripsi"}
                        >
                          {t.description || t.category || "Tanpa deskripsi"}
                        </h4>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={cn(
                              "text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full truncate max-w-[110px] sm:max-w-none",
                              style.pill,
                            )}
                          >
                            {t.category || "Umum"}
                          </span>
                          <span className="text-[9px] sm:text-[10px] font-semibold text-text-muted flex items-center gap-1 truncate max-w-[110px] sm:max-w-none">
                            <CreditCard size={10} className="shrink-0" />
                            <span className="truncate">
                              {t.wallet_name || "Cash"}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <span
                          className={cn(
                            "text-xs sm:text-sm md:text-base font-extrabold tabular-nums whitespace-nowrap text-right",
                            isIncome ? "text-[#16A34A]" : "text-text-main",
                          )}
                        >
                          {isIncome ? "+" : "-"}
                          {formatRp(t.amount)}
                        </span>

                        {/* Actions Menu */}
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDropdown(
                                activeDropdown === t.id ? null : t.id,
                              );
                            }}
                            className="p-1.5 text-text-muted hover:text-text-main hover:bg-card rounded-full transition-colors flex items-center justify-center cursor-pointer"
                            aria-label="Menu Transaksi"
                          >
                            <MoreVertical size={15} />
                          </button>

                          {activeDropdown === t.id && (
                            <div className="absolute right-0 top-full mt-1.5 w-36 bg-card border border-card-border shadow-xl rounded-2xl z-50 p-1.5 animate-in zoom-in-95">
                              <button
                                onClick={() => handleEdit(t)}
                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-text-main hover:bg-card-alt rounded-xl transition-colors cursor-pointer"
                              >
                                <Edit size={14} className="text-[#3B6EC2]" /> Edit
                              </button>
                              <button
                                onClick={() => handleDelete(t.id)}
                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                              >
                                <Trash2 size={14} /> Hapus
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}

        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAllTransactions((value) => !value)}
            className="rounded-full bg-[#3B6EC2] hover:bg-[#325FA9] px-6 py-2.5 text-xs font-bold text-white transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            {showAllTransactions
              ? "Tampilkan Lebih Sedikit"
              : "Tampilkan Semua Riwayat"}
          </button>
        </div>
      </section>
    </div>
  );
};

export default Transactions;
