import React, { useState, useEffect, useRef, useMemo } from "react";
import axios from "axios";
import { SkeletonRows } from "../components/Skeleton";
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
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const Transactions = () => {
  const [transactions, setTransactions] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const RECENT_TRANSACTIONS_LIMIT = 20;
  const MAX_TRANSACTIONS_LIMIT = 500;

  // Dropdown States
  const [activeDropdown, setActiveDropdown] = useState(null); // 'type', 'wallet', 'date', 'menu_id'
  const dropdownRef = useRef(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterWallet, setFilterWallet] = useState("");
  const [dateFilter, setDateFilter] = useState("Semua Waktu"); // Semua Waktu, Hari Ini, Minggu Ini, Bulan Ini, Custom
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const formatRp = (num) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    })
      .format(num || 0)
      .replace("IDR", "Rp");
  };

  const getRelativeDates = (filterName) => {
    const today = new Date();

    // Helper agar tidak terkena bug zona waktu (Timezone shift) seperti .toISOString()
    const getLocalYMD = (d) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };

    let start = "";
    let end = "";

    if (filterName === "Hari Ini") {
      start = end = getLocalYMD(today);
    } else if (filterName === "Minggu Ini") {
      // Menghindari mutasi objek asli
      const day = today.getDay(); // 0 (Minggu) sampai 6 (Sabtu)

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
  };

  const fetchTransactions = async () => {
    setIsLoading(true);
    try {
      const limit = showAllTransactions ? MAX_TRANSACTIONS_LIMIT : RECENT_TRANSACTIONS_LIMIT;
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

      const res = await axios.get("/api/transactions", { params });
      setTransactions(res.data);
    } catch {
      console.error("Failed to fetch transactions:");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    axios
      .get("/api/wallets")
      .then((res) => setWallets(res.data))
      .catch(console.error);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTransactions();
    }, 400);
    return () => clearTimeout(timer);
  }, [
    filterType,
    filterWallet,
    dateFilter,
    customStart,
    customEnd,
    searchQuery,
    showAllTransactions,
  ]);

  useEffect(() => {
    const handlePortfolioChanged = () => fetchTransactions();
    document.addEventListener("portfolio-changed", handlePortfolioChanged);
    return () => document.removeEventListener("portfolio-changed", handlePortfolioChanged);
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

  useEffect(() => {
    const handleExport = () => exportCSV();
    document.addEventListener("export-csv", handleExport);
    return () => document.removeEventListener("export-csv", handleExport);
  }, [transactions]);

  const handleDelete = async (id) => {
    if (!window.confirm("Yakin ingin menghapus transaksi ini?")) return;
    try {
      await axios.delete(`/api/transactions/${id}`);
      setActiveDropdown(null);
      fetchTransactions();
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

  const exportCSV = () => {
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
  };

    const searchFiltered = useMemo(() => {
    if (!searchQuery) return transactions;
    return transactions.filter(
      (t) =>
        (t.description || "")
          .toLowerCase()
          .includes(searchQuery.toLowerCase()) ||
        (t.category || "").toLowerCase().includes(searchQuery.toLowerCase()),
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

  const groupTransactions = () => {
    const filtered = searchFiltered;
    return filtered.reduce((groups, t) => {
      const d = new Date(t.date);
      const day = d.toLocaleDateString("id-ID", { weekday: "long" });
      const rest = d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const dateStr = `${day.charAt(0).toUpperCase() + day.slice(1)}, ${rest}`;

      if (!groups[dateStr])
        groups[dateStr] = { date: dateStr, total: 0, items: [] };
      groups[dateStr].items.push(t);
      groups[dateStr].total +=
        t.type === "income" ? parseFloat(t.amount) : -parseFloat(t.amount);
      return groups;
    }, {});
  };

  const groupedData = groupTransactions();
  const groupedEntries = Object.values(groupedData);

  const selectedWalletName =
    wallets.find((w) => String(w.id) === String(filterWallet))?.name ||
    "Semua Dompet";
  const selectedTypeLabel =
    filterType === "income"
      ? "Pemasukan"
      : filterType === "expense"
        ? "Pengeluaran"
        : "Semua Tipe";

  const activeChips = [
    filterType ? `Tipe: ${selectedTypeLabel}` : null,
    filterWallet ? `Dompet: ${selectedWalletName}` : null,
    dateFilter !== "Semua Waktu" ? `Tanggal: ${dateFilter}` : null,
    searchQuery ? `Cari: ${searchQuery}` : null,
  ].filter(Boolean);

  const FilterButton = ({ id, icon: Icon, label }) => (
    <button
      onClick={() => setActiveDropdown(activeDropdown === id ? null : id)}
      className={cn(
        "w-full flex items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-1.5 rounded-full border transition-all text-xs font-medium",
        activeDropdown === id
          ? "border-brand text-brand bg-brand/5"
          : "border-card-border text-text-muted hover:border-text-muted",
      )}
    >
      <Icon size={13} className="shrink-0" />
      <span className="text-[10px] sm:text-xs font-bold truncate max-w-[65px] sm:max-w-none">{label}</span>
      <ChevronDown size={11} className="shrink-0" />
    </button>
  );

  return (
    <div
      className="space-y-6 sm:space-y-8 pb-32 animate-in fade-in duration-700 font-sans w-full max-w-full overflow-x-hidden"
      ref={dropdownRef}
    >
      {/* Premium Hero Section */}
      <section className="relative overflow-hidden rounded-3xl md:rounded-[2.5rem] bg-card border border-card-border shadow-2xl p-4 sm:p-7 md:p-10 text-text-main flex flex-col md:flex-row items-stretch md:items-center justify-between gap-5 md:gap-8 min-w-0 max-w-full">
        <div className="absolute top-0 right-0 w-64 h-64 bg-brand/5 rounded-full blur-[80px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-[80px] pointer-events-none" />
        
        <div className="relative z-10 min-w-0 max-w-full">
          <p className="text-[10px] font-black uppercase tracking-[0.24em] text-text-muted mb-2">
            Net Cash Flow Filtered
          </p>
          <div className="flex items-center gap-3 min-w-0">
            <h2 className={cn(
              "text-2xl sm:text-4xl md:text-5xl font-black tracking-tighter tabular-nums truncate",
              (summary.income - summary.expense) >= 0 ? "text-emerald-500" : "text-rose-500"
            )}>
              {summary.income - summary.expense >= 0 ? "+" : ""}
              {formatRp(summary.income - summary.expense)}
            </h2>
          </div>
          <p className="mt-2 text-xs font-bold text-text-muted flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-brand animate-pulse shrink-0" />
            <span className="truncate">{searchFiltered.length} transaksi ditampilkan {activeChips.length > 0 ? " (terfilter)" : ""}</span>
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-2.5 sm:gap-4 md:flex md:w-auto w-full min-w-0">
          <div className="bg-body/50 backdrop-blur-xl p-3 sm:p-4 md:p-5 rounded-2xl md:rounded-3xl border border-card-border/50 flex-1 md:w-48 shadow-lg shadow-black/5 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 mb-1.5 sm:mb-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                <ArrowUpRight size={14} strokeWidth={3} className="sm:w-4 sm:h-4" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-text-muted">In</span>
            </div>
            <p className="text-xs sm:text-sm md:text-xl font-black text-emerald-500 tabular-nums whitespace-nowrap truncate leading-tight" title={formatRp(summary.income)}>
              {formatRp(summary.income)}
            </p>
          </div>
          <div className="bg-body/50 backdrop-blur-xl p-3 sm:p-4 md:p-5 rounded-2xl md:rounded-3xl border border-card-border/50 flex-1 md:w-48 shadow-lg shadow-black/5 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 mb-1.5 sm:mb-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                <ArrowDownRight size={14} strokeWidth={3} className="sm:w-4 sm:h-4" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-text-muted">Out</span>
            </div>
            <p className="text-xs sm:text-sm md:text-xl font-black text-rose-500 tabular-nums whitespace-nowrap truncate leading-tight" title={formatRp(summary.expense)}>
              {formatRp(summary.expense)}
            </p>
          </div>
        </div>
      </section>

      {/* Floating Filters Bar */}
      <section className="sticky top-20 z-30 bg-body/80 backdrop-blur-xl border border-card-border/50 rounded-2xl md:rounded-full p-2 flex flex-col md:flex-row md:items-center gap-2.5 sm:gap-3 shadow-lg shadow-black/5 w-full max-w-full min-w-0">
        <div className="flex-1 flex items-center gap-3 px-3 sm:px-4 h-10 border-b md:border-b-0 md:border-r border-card-border/50 min-w-0">
          <Search size={16} className="text-brand shrink-0" />
          <input
            type="text"
            placeholder="Cari transaksi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent border-none text-text-main placeholder-text-muted text-sm outline-none font-bold"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2 px-1 sm:px-2 pb-1 md:pb-0 relative w-full sm:w-auto">
          <div className="relative min-w-0">
            <FilterButton id="type" icon={Filter} label={selectedTypeLabel} />
            {activeDropdown === "type" && (
              <div className="absolute top-full left-0 mt-3 w-44 sm:w-48 bg-card border border-card-border shadow-2xl rounded-2xl z-50 p-2 animate-in slide-in-from-top-2">
                {["", "income", "expense"].map((t, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setFilterType(t);
                      setActiveDropdown(null);
                    }}
                    className="w-full text-left px-3 sm:px-4 py-2 rounded-xl text-xs font-bold text-text-main hover:bg-brand/10 hover:text-brand transition-colors"
                  >
                    {t === "" ? "Semua Tipe" : t === "income" ? "Pemasukan" : "Pengeluaran"}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative min-w-0">
            <FilterButton id="wallet" icon={CreditCard} label={selectedWalletName} />
            {activeDropdown === "wallet" && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 mt-3 w-52 sm:w-56 bg-card border border-card-border shadow-2xl rounded-2xl z-50 p-2 animate-in slide-in-from-top-2">
                <button
                  onClick={() => {
                    setFilterWallet("");
                    setActiveDropdown(null);
                  }}
                  className="w-full text-left px-3 sm:px-4 py-2 rounded-xl text-xs font-bold text-text-main hover:bg-brand/10 hover:text-brand transition-colors"
                >
                  Semua Dompet
                </button>
                {wallets.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => {
                      setFilterWallet(w.id);
                      setActiveDropdown(null);
                    }}
                    className="w-full text-left px-3 sm:px-4 py-2 rounded-xl text-xs font-bold text-text-main hover:bg-brand/10 hover:text-brand transition-colors truncate"
                  >
                    {w.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <FilterButton id="date" icon={Calendar} label={dateFilter} />
            {activeDropdown === "date" && (
              <div className="absolute top-full right-0 md:left-0 mt-3 w-52 bg-card border border-card-border shadow-2xl rounded-2xl z-50 p-2 animate-in slide-in-from-top-2">
                {["Semua Waktu", "Hari Ini", "Minggu Ini", "Bulan Ini", "Custom"].map((d, i) => (
                  <div key={i}>
                    <button
                      onClick={() => {
                        setDateFilter(d);
                        if (d !== "Custom") setActiveDropdown(null);
                      }}
                      className={cn(
                        "w-full text-left px-4 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-between",
                        dateFilter === d ? "bg-brand text-white shadow-md shadow-brand/20" : "text-text-main hover:bg-brand/10 hover:text-brand"
                      )}
                    >
                      {d}
                    </button>
                    {d === "Custom" && dateFilter === "Custom" && (
                      <div className="mt-2 p-3 space-y-3 bg-body/50 rounded-xl border border-card-border">
                        <input
                          type="date"
                          value={customStart}
                          onChange={(e) => setCustomStart(e.target.value)}
                          className="w-full bg-card border border-card-border text-xs font-bold rounded-lg px-3 py-2 outline-none text-text-main focus:border-brand transition-colors"
                        />
                        <input
                          type="date"
                          value={customEnd}
                          onChange={(e) => setCustomEnd(e.target.value)}
                          className="w-full bg-card border border-card-border text-xs font-bold rounded-lg px-3 py-2 outline-none text-text-main focus:border-brand transition-colors"
                        />
                        <button
                          onClick={() => setActiveDropdown(null)}
                          className="w-full bg-brand hover:bg-brand-hover text-white text-xs py-2 rounded-lg font-black uppercase tracking-wider transition-colors shadow-lg shadow-brand/20"
                        >
                          Terapkan
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Selected Filters Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap gap-2 px-2 -mt-3">
          {activeChips.map((chip, idx) => (
            <span
              key={idx}
              className="text-[9px] font-black tracking-widest uppercase px-3 py-1.5 rounded-full bg-brand/10 text-brand border border-brand/20 shadow-sm"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      {/* Transactions List */}
      <section className="space-y-8">
        {isLoading ? (
          <SkeletonRows count={5} />
        ) : groupedEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 bg-card/30 rounded-[3rem] border-2 border-dashed border-card-border">
            <div className="w-16 h-16 rounded-full bg-body flex items-center justify-center mb-4">
              <Search size={24} className="text-text-muted" />
            </div>
            <p className="text-sm font-bold text-text-muted">Tidak ada transaksi ditemukan.</p>
          </div>
        ) : (
          groupedEntries.map((group, index) => (
            <div key={index} className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: `${index * 100}ms` }}>
              {/* Modern Date Header */}
              <div className="flex items-center gap-4 mb-4 px-2">
                <h3 className="text-xs font-black uppercase tracking-widest text-text-main">
                  {group.date}
                </h3>
                <div className="h-[1px] flex-1 bg-card-border/50" />
                <span className={cn(
                  "text-xs font-black tabular-nums px-3 py-1 rounded-full",
                  group.total > 0 ? "bg-emerald-500/10 text-emerald-500" : group.total < 0 ? "bg-rose-500/10 text-rose-500" : "bg-body text-text-muted"
                )}>
                  {group.total > 0 ? "+" : ""}{formatRp(group.total)}
                </span>
              </div>

              {/* Transactions Cards */}
              <div className="space-y-3">
                {group.items.map((t) => {
                  const isIncome = t.type === "income";
                  return (
                    <div
                      key={t.id}
                      className="group relative flex items-center gap-3 sm:gap-4 p-3.5 sm:p-4 md:p-5 bg-card hover:bg-card-hover border border-card-border rounded-2xl sm:rounded-3xl transition-all shadow-[0_4px_20px_-10px_rgba(0,0,0,0.1)] hover:shadow-xl overflow-visible"
                    >
                      <div className={cn(
                        "w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 shadow-inner",
                        isIncome ? "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white" : "bg-gradient-to-br from-rose-400 to-rose-600 text-white"
                      )}>
                        {isIncome ? <ArrowUpRight size={18} strokeWidth={3} className="sm:w-5 sm:h-5" /> : <ArrowDownRight size={18} strokeWidth={3} className="sm:w-5 sm:h-5" />}
                      </div>

                      <div className="flex-1 min-w-0 pr-1">
                        <h4 className="text-xs sm:text-sm md:text-base font-black text-text-main line-clamp-2 mb-0.5">
                          {t.description || "Tanpa deskripsi"}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="text-[9px] sm:text-[10px] font-bold text-text-muted uppercase tracking-wider bg-body px-1.5 sm:px-2 py-0.5 rounded-md truncate max-w-[90px] sm:max-w-none">
                            {t.category || "Umum"}
                          </span>
                          <span className="text-[9px] sm:text-[10px] font-bold text-text-muted uppercase tracking-wider flex items-center gap-1 truncate max-w-[110px] sm:max-w-none">
                            <CreditCard size={10} className="shrink-0" /> <span className="truncate">{t.wallet_name || "Cash"}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0 gap-1">
                        <span className={cn(
                          "text-sm sm:text-base md:text-lg font-black tabular-nums whitespace-nowrap",
                          isIncome ? "text-emerald-500" : "text-rose-500"
                        )}>
                          {isIncome ? "+" : ""}{formatRp(t.amount)}
                        </span>
                        
                        {/* Hover Actions Menu */}
                        <div className="relative">
                          <button
                            onClick={() => setActiveDropdown(activeDropdown === t.id ? null : t.id)}
                            className="p-1 sm:p-1.5 text-text-muted hover:text-text-main bg-body hover:bg-card-border rounded-lg transition-colors"
                          >
                            <MoreVertical size={14} />
                          </button>
                          
                          {activeDropdown === t.id && (
                            <div className="absolute right-0 top-full mt-2 w-36 bg-card border border-card-border shadow-2xl rounded-xl z-50 p-1.5 animate-in zoom-in-95">
                              <button onClick={() => handleEdit(t)} className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-text-main hover:bg-brand/10 hover:text-brand rounded-lg transition-colors">
                                <Edit size={14} /> Edit
                              </button>
                              <button onClick={() => handleDelete(t.id)} className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors">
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

        <div className="pt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAllTransactions((value) => !value)}
            className="rounded-full bg-brand hover:bg-brand-hover px-6 py-3 text-[11px] font-black uppercase tracking-[0.2em] text-white transition-all shadow-xl shadow-brand/25 active:scale-95"
          >
            {showAllTransactions ? "Tampilkan Lebih Sedikit" : "Tampilkan Lebih Banyak"}
          </button>
        </div>
      </section>
    </div>
  );
};

export default Transactions;
