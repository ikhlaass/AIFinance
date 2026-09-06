import React, { useState, useEffect } from "react";
import {
  Briefcase,
  Plus, Minus,
  TrendingUp,
  TrendingDown,
  Trash2,
  Search,
  X,
  Building2,
  Calendar,
  ChevronDown,
  Info,
  RefreshCw,
  Wallet,
  ArrowUpCircle,
  Gem,
  MapPin,
  Handshake,
  Coins,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Skeleton } from "../components/Skeleton";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const Assets = () => {
  const [assets, setAssets] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isYieldModalOpen, setIsYieldModalOpen] = useState(false);
  const [activeAsset, setActiveAsset] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastMarketSyncAt, setLastMarketSyncAt] = useState(null);

  // Form State
  const [priceSource, setPriceSource] = useState("api"); // 'api' | 'manual'
  const [ticker, setTicker] = useState("");
  const [name, setName] = useState("");
  const [unitType, setUnitType] = useState("Unit");
  const [quantity, setQuantity] = useState("1");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [totalValue, setTotalValue] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [broker, setBroker] = useState("");
  const [txDate, setTxDate] = useState(new Date().toISOString().split("T")[0]);
  const [selectedWalletId, setSelectedWalletId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tickerSuggestions, setTickerSuggestions] = useState([]);
  const [showTickerSuggestions, setShowTickerSuggestions] = useState(false);
  const [isSearchingTicker, setIsSearchingTicker] = useState(false);
  const [selectedTickerInfo, setSelectedTickerInfo] = useState(null); // {symbol, name, exchange, currentPrice}
  const [manualCategory, setManualCategory] = useState("Lainnya");
  const [location, setLocation] = useState("");

  // Yield State
  const [yieldAmount, setYieldAmount] = useState("");
  const [yieldWalletId, setYieldWalletId] = useState("");
  const [yieldDate, setYieldDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [yieldDesc, setYieldDesc] = useState("");

  // Withdraw State
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawQuantity, setWithdrawQuantity] = useState("");
  const [withdrawWalletId, setWithdrawWalletId] = useState("");
  const [withdrawDate, setWithdrawDate] = useState(new Date().toISOString().split("T")[0]);
  const [withdrawDesc, setWithdrawDesc] = useState("");

  useEffect(() => {
    const keyword = ticker.trim();
    if (!keyword) {
      setTickerSuggestions([]);
      setShowTickerSuggestions(false);
      setIsSearchingTicker(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingTicker(true);
      try {
        const response = await fetch(
          `/api/market/suggest?q=${encodeURIComponent(keyword)}&t=${Date.now()}`,
          { cache: "no-store" },
        );
        const data = await response.json();
        if (cancelled) return;

        if (Array.isArray(data)) {
          setTickerSuggestions(data);
          setShowTickerSuggestions(true);
        } else {
          setTickerSuggestions([]);
          setShowTickerSuggestions(false);
        }
      } catch {
        if (!cancelled) {
          setTickerSuggestions([]);
          setShowTickerSuggestions(false);
        }
      } finally {
        if (!cancelled) setIsSearchingTicker(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ticker]);

  const resolveLastMarketSyncAt = (assetList) => {
    if (!Array.isArray(assetList)) return null;

    const timestamps = assetList
      .filter((asset) => asset.type === "market" && asset.price_updated_at)
      .map((asset) => new Date(asset.price_updated_at).getTime())
      .filter((ts) => Number.isFinite(ts));

    if (timestamps.length === 0) return null;
    return new Date(Math.max(...timestamps)).toISOString();
  };

  const notifyPortfolioChanged = () => {
    document.dispatchEvent(new CustomEvent("portfolio-changed"));
  };

  const fetchInitialData = async () => {
    setIsLoading(true);
    try {
      const [assetRes, walletRes] = await Promise.all([
        fetch("/api/assets").then((r) => r.json()),
        fetch("/api/wallets").then((r) => r.json()),
      ]);

      if (Array.isArray(assetRes)) {
        setAssets(assetRes);
        setLastMarketSyncAt(resolveLastMarketSyncAt(assetRes));
      }
      if (Array.isArray(walletRes)) setWallets(walletRes);
    } catch (error) {
      console.error("Failed to fetch initial data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
    const handleOpenModal = () => setIsModalOpen(true);
    document.addEventListener("open-asset-modal", handleOpenModal);
    return () =>
      document.removeEventListener("open-asset-modal", handleOpenModal);
  }, []);

  const refreshPrices = async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch(`/api/assets?force=1&t=${Date.now()}`, {
        cache: "no-store",
      });
      const data = await response.json();
      setAssets(data);
      setLastMarketSyncAt(resolveLastMarketSyncAt(data));
    } catch (err) {
      console.error("Refresh failed:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const isApi = priceSource === "api";
    const tickerText = ticker.trim();
    const qtyNum = parseFloat(quantity) || 1;
    const purchaseNum = parseFloat(purchasePrice) || 0;
    const estNum = parseFloat(estimatedValue) || 0;

    if (isApi) {
      if (!tickerText) { alert("Pilih ticker aset terlebih dahulu!"); return; }
      if (purchaseNum <= 0) { alert("Harga beli per unit harus diisi!"); return; }
    } else {
      if (!name.trim()) { alert("Nama aset wajib diisi!"); return; }
      if (purchaseNum <= 0) { alert("Harga beli harus diisi!"); return; }
      if (estNum <= 0) { alert("Estimasi nilai saat ini harus diisi!"); return; }
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: isApi ? "market" : "custom",
          ticker: isApi ? tickerText : null,
          name: name.trim() || tickerText.toUpperCase() || "Portfolio Item",
          unit_type: unitType,
          quantity: isApi ? qtyNum : qtyNum,
          purchase_price: isApi ? purchaseNum : purchaseNum,
          total_value: isApi ? purchaseNum * qtyNum : estNum,
          broker,
          wallet_id: selectedWalletId || null,
          transaction_date: txDate,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Server error");

      setIsModalOpen(false);
      resetForm();
      fetchInitialData();
      notifyPortfolioChanged();
    } catch (error) {
      alert("Gagal menyimpan aset: " + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleYieldSubmit = async (e) => {
    e.preventDefault();
    if (!yieldWalletId) {
      alert("Pilih dompet tujuan!");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/assets/yield", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: activeAsset.id,
          wallet_id: yieldWalletId,
          amount: parseFloat(yieldAmount),
          transaction_date: yieldDate,
          description: yieldDesc || `Yield from ${activeAsset.name}`,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Server error");

      setIsYieldModalOpen(false);
      resetYieldForm();
      fetchInitialData();
      notifyPortfolioChanged();
    } catch (error) {
      alert("Gagal merekam hasil: " + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    if (!withdrawWalletId) {
      alert("Pilih dompet tujuan!");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/assets/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: activeAsset.id,
          wallet_id: withdrawWalletId,
          withdrawn_amount: parseFloat(withdrawAmount),
          withdrawn_quantity: withdrawQuantity ? parseFloat(withdrawQuantity) : null,
          transaction_date: withdrawDate,
          description: withdrawDesc || `Tarik modal dari ${activeAsset.name}`,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Server error");

      setIsWithdrawModalOpen(false);
      setWithdrawAmount("");
      setWithdrawQuantity("");
      setWithdrawWalletId("");
      setWithdrawDate(new Date().toISOString().split("T")[0]);
      setWithdrawDesc("");
      
      fetchInitialData();
      notifyPortfolioChanged();
    } catch (error) {
      alert("Gagal menarik modal: " + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Hapus investasi?")) return;
    try {
      const response = await fetch(`/api/assets/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete");
      fetchInitialData();
      notifyPortfolioChanged();
    } catch {
      alert("Gagal menghapus");
    }
  };

  const resetForm = () => {
    setPriceSource("api");
    setTicker("");
    setName("");
    setUnitType("Unit");
    setQuantity("1");
    setPurchasePrice("");
    setTotalValue("");
    setEstimatedValue("");
    setBroker("");
    setTxDate(new Date().toISOString().split("T")[0]);
    setSelectedWalletId("");
    setTickerSuggestions([]);
    setShowTickerSuggestions(false);
    setSelectedTickerInfo(null);
    setManualCategory("Lainnya");
    setLocation("");
  };

  const resetYieldForm = () => {
    setYieldAmount("");
    setYieldWalletId("");
    setYieldDate(new Date().toISOString().split("T")[0]);
    setYieldDesc("");
    setActiveAsset(null);
  };

  const formatRp = (num) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    })
      .format(num || 0)
      .replace("IDR", "Rp");
  };

  const formatDateTime = (isoString) => {
    if (!isoString) return "Belum ada data market";
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return "Belum ada data market";

    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(dt);
  };

  const getAssetMeta = (asset) => {
    const isMarket = asset.type === "market";
    const label = isMarket ? "Aset Pasar" : "Aset Statis";
    const tone = isMarket
      ? "bg-brand/10 text-brand border-brand/20"
      : "bg-amber-500/10 text-amber-500 border-amber-500/20";
    const dot = isMarket ? "bg-brand" : "bg-amber-500";
    const subtitle = isMarket
      ? "Nilai bergerak otomatis mengikuti pasar"
      : "Nilai mengikuti perjanjian / pencairan";
    return { label, tone, dot, subtitle, isMarket };
  };

  const getTickerBadgeLabel = (asset) => {
    if (!asset?.ticker)
      return (asset?.name || "").substring(0, 2).toUpperCase();

    const ticker = String(asset.ticker).toUpperCase();
    if (ticker.includes("-")) return ticker.split("-")[0];
    if (ticker.includes(".")) return ticker.split(".")[0];
    return ticker.length > 6 ? ticker.substring(0, 6) : ticker;
  };

  const totalMarketValue = assets
    .filter((asset) => asset.type === "market")
    .reduce(
      (acc, asset) =>
        acc + Number(asset.current_value || asset.total_value || 0),
      0,
    );

  const totalStaticValue = assets
    .filter((asset) => asset.type !== "market")
    .reduce((acc, asset) => acc + Number(asset.total_value || 0), 0);

  const totalVisibleValue = totalMarketValue + totalStaticValue;

  const totalPortfolioValue = assets.reduce(
    (acc, curr) => acc + Number(curr.current_value || curr.total_value),
    0,
  );

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500 font-sans">
      {/* Universal Investment Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-1">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div>
            <span className="text-[11px] font-bold uppercase text-primary tracking-wider font-mono">
              {assets.length} ACTIVE ASSETS
            </span>
          </div>
          <p className="text-[10px] font-semibold text-text-muted tracking-wide">
            Market terakhir diperbarui: {formatDateTime(lastMarketSyncAt)}
          </p>
        </div>
        <button
          onClick={refreshPrices}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-4 py-2 bg-card border border-card-border rounded-xl text-xs font-semibold text-text-muted hover:text-text-main transition-all shadow-sm active:scale-95"
        >
          <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
          Refresh Layar Harga
        </button>
      </div>

      {/* Main Portfolio Value Card */}
      <section className="relative overflow-hidden rounded-3xl md:rounded-[2.5rem] brand-gradient p-5 sm:p-8 md:p-12 text-white shadow-[0_24px_60px_-20px_rgba(79,70,229,0.7)] group">
        <div className="absolute -top-16 -right-10 w-72 h-72 rounded-full bg-white/15 blur-3xl animate-float-slow" />
        <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="min-w-0 text-center md:text-left">
            <p className="text-[10px] font-bold text-white/75 uppercase tracking-[0.2em] mb-2 font-mono">
              Total Portfolio Value
            </p>
            <h2 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-black tracking-tighter leading-tight break-words tabular-nums">
              {formatRp(totalPortfolioValue)}
            </h2>
            <p className="text-xs sm:text-sm text-white/75 font-medium mt-2.5 sm:mt-3 max-w-xl break-words">
              Gabungan aset pasar yang bergerak otomatis dan aset statis yang
              mengikuti perjanjian atau pencairan.
            </p>
          </div>
          <div className="bg-white/15 backdrop-blur text-white px-8 py-6 rounded-[2rem] border border-white/20 flex flex-col items-center justify-center shadow-2xl group-hover:scale-105 transition-transform duration-500">
            <Gem size={24} className="text-accent mb-2" />
            <p className="text-[10px] font-black text-white/60 uppercase tracking-widest mb-1">
              Status
            </p>
            <p className="text-2xl font-black tracking-tight text-white">
              VIBRANT
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-card border border-white/20 bg-white/10 backdrop-blur p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white">
                Aset Pasar
              </span>
              <span className="text-xs font-bold text-white/60">Dinamis</span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-white rounded-full"
                style={{
                  width:
                    totalVisibleValue > 0
                      ? `${(totalMarketValue / totalVisibleValue) * 100}%`
                      : "0%",
                }}
              ></div>
            </div>
            <p className="text-sm font-black text-white mt-3 tabular-nums">
              {formatRp(totalMarketValue)}
            </p>
          </div>
          <div className="rounded-card border border-white/20 bg-white/10 backdrop-blur p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-200">
                Aset Statis
              </span>
              <span className="text-xs font-bold text-white/60">Kontrak</span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-amber-300 rounded-full"
                style={{
                  width:
                    totalVisibleValue > 0
                      ? `${(totalStaticValue / totalVisibleValue) * 100}%`
                      : "0%",
                }}
              ></div>
            </div>
            <p className="text-sm font-black text-white mt-3 tabular-nums">
              {formatRp(totalStaticValue)}
            </p>
          </div>
        </div>
      </section>

      {/* Grid Content */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-[170px] rounded-card" />
            ))}
          </div>
        ) : assets.length === 0 ? (
          <div className="bg-card border border-card-border rounded-[2rem] flex flex-col items-center justify-center py-24 text-center opacity-40">
            <Coins size={40} className="text-text-muted mb-4" />
            <p className="text-[10px] font-black text-text-muted uppercase tracking-[0.3em]">
              No Records Found
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {assets.map((asset) => {
              const meta = getAssetMeta(asset);
              const currentVal = Number(
                asset.current_value || asset.total_value,
              );
              const costBasis =
                Number(asset.purchase_price) * Number(asset.quantity);
              const totalReturn = Number(asset.total_yield || 0);
              const roiPercent =
                costBasis > 0
                  ? ((currentVal - costBasis + totalReturn) / costBasis) * 100
                  : 0;
              const isProfit = roiPercent >= 0;

              return (
                <div
                  key={asset.id}
                  className={cn(
                    "border rounded-card p-4 px-5 transition-all duration-500 group relative overflow-hidden flex flex-col justify-between min-h-[170px] shadow-xl",
                    asset.type === "market"
                      ? "bg-card border-brand/15 hover:border-brand/40"
                      : "bg-card border-amber-500/15 hover:border-amber-500/40",
                  )}
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700"></div>

                  <div className="relative z-10 flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center font-black text-[11px] tracking-tight shadow-inner uppercase border",
                          asset.type === "market"
                            ? "bg-brand/10 text-brand border-brand/20"
                            : "bg-amber-500/10 text-amber-500 border-amber-500/20",
                        )}
                        title={asset.ticker || asset.name}
                      >
                        <span className="whitespace-nowrap leading-none">
                          {getTickerBadgeLabel(asset)}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <h3 className="font-black text-text-main text-xs uppercase tracking-tight truncate max-w-[120px]">
                          {asset.name}
                        </h3>
                        <p className="text-[9px] text-text-muted font-bold uppercase tracking-widest">
                          {asset.broker || "Personal"}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => {
                          setActiveAsset(asset);
                          setIsWithdrawModalOpen(true);
                        }}
                        className="flex items-center gap-1 px-2 py-1 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white rounded-lg transition-all text-[9px] font-black uppercase tracking-tighter"
                        title="Tarik Modal"
                      >
                        <Minus size={10} />
                        Tarik
                      </button>
                      <button
                        onClick={() => {
                          setActiveAsset(asset);
                          setIsYieldModalOpen(true);
                        }}
                        className="flex items-center gap-1 px-2 py-1 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-lg transition-all text-[9px] font-black uppercase tracking-tighter"
                        title="Record Income"
                      >
                        <Plus size={10} />
                        Hasil
                      </button>
                      <button
                        onClick={() => handleDelete(asset.id)}
                        className="p-1 px-2 text-text-muted hover:text-rose-500 transition-colors pointer-events-auto"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  <div
                    className={cn(
                      "relative z-10 inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-[0.2em] w-fit mb-4",
                      meta.tone,
                    )}
                  >
                    <span
                      className={cn("w-2 h-2 rounded-full", meta.dot)}
                    ></span>
                    {meta.label}
                  </div>

                  <div className="relative z-10 space-y-3">
                    <div className="flex justify-between items-end">
                      <div className="flex flex-col gap-1">
                        <p className="text-[9px] text-text-muted font-black uppercase tracking-widest">
                          {asset.type === "market"
                            ? "Market Value"
                            : "Contract Value"}
                        </p>
                        <h4 className="text-lg sm:text-xl font-black text-text-main tracking-tighter leading-none whitespace-nowrap tabular-nums">
                          {formatRp(currentVal)}
                        </h4>
                      </div>
                      <div className="text-right flex flex-col items-end gap-1">
                        <div
                          className={cn(
                            "flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full",
                            isProfit
                              ? "text-emerald-500 bg-emerald-500/10"
                              : "text-rose-500 bg-rose-500/10",
                          )}
                        >
                          {isProfit ? (
                            <TrendingUp size={10} />
                          ) : (
                            <TrendingDown size={10} />
                          )}
                          {roiPercent.toFixed(1)}%
                        </div>
                        <p className="text-[9px] text-text-muted font-bold">
                          {asset.type === "market" ? "Unrealized" : "Yield"}:{" "}
                          {formatRp(totalReturn)}
                        </p>
                      </div>
                    </div>
                    <p className="text-[10px] text-text-muted leading-relaxed">
                      {meta.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Investment Modal — Redesigned with Price Source Tabs */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in"
            onClick={() => setIsModalOpen(false)}
          />
          <div className="relative w-full max-w-md sm:max-w-lg bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 md:py-5 flex justify-between items-center border-b border-card-border shrink-0">
              <div>
                <h2 className="text-base sm:text-xl font-black text-text-main tracking-tight">
                  Tambah Aset
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted font-bold uppercase tracking-wider">
                  Pilih sumber harga aset Anda
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-3.5 sm:p-6 md:p-7 space-y-3 sm:space-y-4 overflow-y-auto flex-1 custom-scrollbar"
            >
              {/* Tab Switcher */}
              <div className="flex gap-1 sm:gap-2 p-1 sm:p-1.5 bg-slate-500/5 rounded-xl sm:rounded-2xl border border-card-border">
                <button type="button" onClick={() => { setPriceSource('api'); setTicker(''); setName(''); setSelectedTickerInfo(null); }}
                  className={cn('flex-1 py-1.5 sm:py-2.5 px-2 sm:px-4 rounded-lg sm:rounded-xl text-[11px] sm:text-xs md:text-sm font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 sm:gap-2',
                    priceSource === 'api' ? 'bg-[#5B4CF7] text-white shadow-md shadow-[#5B4CF7]/25' : 'text-text-muted hover:text-text-main')}>
                  <RefreshCw size={13} className="shrink-0" /> <span className="truncate">Harga Otomatis</span>
                </button>
                <button type="button" onClick={() => { setPriceSource('manual'); setTicker(''); setSelectedTickerInfo(null); }}
                  className={cn('flex-1 py-1.5 sm:py-2.5 px-2 sm:px-4 rounded-lg sm:rounded-xl text-[11px] sm:text-xs md:text-sm font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 sm:gap-2',
                    priceSource === 'manual' ? 'bg-[#5B4CF7] text-white shadow-md shadow-[#5B4CF7]/25' : 'text-text-muted hover:text-text-main')}>
                  <MapPin size={13} className="shrink-0" /> <span className="truncate">Harga Manual</span>
                </button>
              </div>

              {priceSource === 'api' ? (
                /* ========== TAB: HARGA OTOMATIS (API) ========== */
                <>
                  {/* Ticker Search */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">
                      Cari Saham, Kripto, ETF, Forex
                    </label>
                    <div className="relative">
                      <Search size={15} className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                      <input
                        type="text"
                        placeholder="Ketik BBCA, BTC, Gold..."
                        value={ticker}
                        autoFocus
                        onFocus={() => { if (tickerSuggestions.length > 0) setShowTickerSuggestions(true); }}
                        onBlur={() => { setTimeout(() => setShowTickerSuggestions(false), 200); }}
                        onChange={(e) => { setTicker(e.target.value.toUpperCase()); setSelectedTickerInfo(null); }}
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-3 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-[#5B4CF7] transition-colors"
                      />

                      {showTickerSuggestions && ticker.trim() && (
                        <div className="absolute z-30 left-0 right-0 mt-1 max-h-52 overflow-y-auto rounded-xl sm:rounded-2xl border border-card-border bg-card shadow-2xl p-1.5 space-y-0.5">
                          {isSearchingTicker && (
                            <div className="flex items-center gap-2 px-3 py-2 sm:py-2.5">
                              <RefreshCw size={12} className="animate-spin text-[#5B4CF7]" />
                              <p className="text-xs sm:text-sm text-text-muted font-semibold">Mencari...</p>
                            </div>
                          )}
                          {!isSearchingTicker && tickerSuggestions.length === 0 && (
                            <p className="px-3 py-2 text-xs sm:text-sm text-text-muted font-semibold">Tidak ditemukan. Coba kata kunci lain.</p>
                          )}
                          {!isSearchingTicker && tickerSuggestions.map((item) => (
                            <button
                              key={`${item.symbol}-${item.source || 'src'}`}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                const sym = String(item.symbol || '').toUpperCase();
                                setTicker(sym);
                                if (!name.trim() && item.name) setName(item.name);
                                setSelectedTickerInfo({ symbol: sym, name: item.name, exchange: item.exchange || 'Market' });
                                setShowTickerSuggestions(false);
                              }}
                              className="w-full text-left px-3 py-2 sm:py-2.5 rounded-lg sm:rounded-xl hover:bg-[#5B4CF7]/5 transition-colors flex items-center gap-2.5 group"
                            >
                              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#5B4CF7]/10 flex items-center justify-center shrink-0">
                                <span className="text-[9px] sm:text-[10px] font-black text-[#5B4CF7]">{String(item.symbol).substring(0,3)}</span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-sm font-black text-text-main truncate">{item.symbol}</p>
                                <p className="text-[10px] sm:text-xs text-text-muted font-medium truncate">{item.name}</p>
                              </div>
                              <span className="text-[8px] sm:text-[9px] font-bold text-[#5B4CF7] bg-[#5B4CF7]/10 px-1.5 sm:px-2 py-0.5 rounded uppercase shrink-0">
                                {item.exchange || 'Market'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Asset Info Card — shown when ticker selected */}
                  {selectedTickerInfo && (
                    <div className="bg-[#5B4CF7]/5 border border-[#5B4CF7]/15 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                      <div className="flex items-center gap-2.5 sm:gap-3">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#5B4CF7]/15 flex items-center justify-center shrink-0">
                          <span className="text-[10px] sm:text-xs font-black text-[#5B4CF7]">{String(selectedTickerInfo.symbol).substring(0,4)}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-black text-text-main text-xs sm:text-sm truncate">{selectedTickerInfo.symbol}</p>
                          <p className="text-[10px] sm:text-xs text-text-muted font-medium truncate">{selectedTickerInfo.name}</p>
                        </div>
                        <span className="text-[8px] sm:text-[9px] font-black text-[#5B4CF7] bg-[#5B4CF7]/10 px-2 sm:px-2.5 py-0.5 rounded-full uppercase shrink-0">
                          {selectedTickerInfo.exchange}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Nama Aset */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Nama Aset</label>
                    <input type="text" placeholder="Otomatis terisi, atau ubah manual" value={name} onChange={(e) => setName(e.target.value)}
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-[#5B4CF7]" />
                  </div>

                  {/* Jumlah */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Jumlah</label>
                    <input type="number" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} required placeholder="1"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-[#5B4CF7]" />
                  </div>

                  {/* Harga Beli / Unit */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Harga Beli / Unit</label>
                    <input type="number" step="any" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required placeholder="Per unit"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-[#5B4CF7]" />
                  </div>

                  {/* Tanggal Beli */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tanggal Beli</label>
                    <div className="relative">
                      <Calendar size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-[#5B4CF7]" />
                      <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-[#5B4CF7]" />
                    </div>
                  </div>

                  {/* Broker (Opsional) */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Broker (Opsional)</label>
                    <div className="relative">
                      <Building2 size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                      <input type="text" placeholder="Stockbit..." value={broker} onChange={(e) => setBroker(e.target.value)}
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-[#5B4CF7]" />
                    </div>
                  </div>

                  {/* Wallet */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sumber Dana (Opsional)</label>
                    <div className="relative">
                      <Wallet size={14} className="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                      <select value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)}
                        className="w-full appearance-none bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-7 sm:pr-8 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main transition-all focus:border-[#5B4CF7] cursor-pointer">
                        <option value="">Tidak memotong saldo</option>
                        {wallets.map((w) => (<option key={w.id} value={w.id}>{w.name} ({formatRp(w.balance)})</option>))}
                      </select>
                      <ChevronDown size={14} className="absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                    </div>
                  </div>

                  {/* Smart Summary Card */}
                  {(parseFloat(quantity) > 0 && parseFloat(purchasePrice) > 0) && (() => {
                    const q = parseFloat(quantity) || 0;
                    const p = parseFloat(purchasePrice) || 0;
                    const totalModal = q * p;
                    return (
                      <div className="bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl p-3 sm:p-4 space-y-1.5 sm:space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] sm:text-xs text-text-muted font-semibold">Total Modal</span>
                          <span className="text-xs sm:text-sm font-black text-text-main">{formatRp(totalModal)}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] sm:text-xs text-text-muted">
                          <span>{q} Unit × {formatRp(p)}</span>
                          <span className="text-[9px] sm:text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded">Auto Update</span>
                        </div>
                      </div>
                    );
                  })()}
                </>
              ) : (
                /* ========== TAB: HARGA MANUAL ========== */
                <>
                  {/* Category Chips */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Kategori Aset</label>
                    <div className="flex flex-wrap gap-1.5 sm:gap-2">
                      {[
                        { key: 'Properti', icon: '🏠' },
                        { key: 'Kendaraan', icon: '🚗' },
                        { key: 'Emas Fisik', icon: '🪙' },
                        { key: 'Elektronik', icon: '📱' },
                        { key: 'Perhiasan', icon: '💍' },
                        { key: 'Lainnya', icon: '📦' },
                      ].map((cat) => (
                        <button key={cat.key} type="button" onClick={() => setManualCategory(cat.key)}
                          className={cn('px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all border flex items-center gap-1.5 sm:gap-2',
                            manualCategory === cat.key
                              ? 'bg-[#5B4CF7] text-white border-[#5B4CF7] shadow-sm'
                              : 'bg-slate-500/5 text-text-muted border-card-border hover:border-[#5B4CF7]/40')}>
                          <span>{cat.icon}</span> {cat.key}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Nama Aset */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Nama Aset *</label>
                    <input type="text" placeholder="Rumah Bandung / Avanza 2020" value={name} onChange={(e) => setName(e.target.value)} required
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-[#5B4CF7]" />
                  </div>

                  {/* Jumlah */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Jumlah</label>
                    <input type="number" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} required placeholder="1"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-[#5B4CF7]" />
                  </div>

                  {/* Harga Beli (Rp) */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Harga Beli (Rp)</label>
                    <input type="number" step="any" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required placeholder="0"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-[#5B4CF7]" />
                  </div>

                  {/* Estimasi Nilai Saat Ini */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Estimasi Nilai Saat Ini (Rp) *</label>
                    <input type="number" step="any" placeholder="Nilai perkiraan sekarang" value={estimatedValue}
                      onChange={(e) => setEstimatedValue(e.target.value)} required
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-[#5B4CF7]" />
                  </div>

                  {/* Tanggal Beli */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tanggal Beli</label>
                    <div className="relative">
                      <Calendar size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-[#5B4CF7]" />
                      <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-[#5B4CF7]" />
                    </div>
                  </div>

                  {/* Lokasi (Opsional) */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Lokasi (Opsional)</label>
                    <div className="relative">
                      <MapPin size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                      <input type="text" placeholder="Bandung..." value={location} onChange={(e) => setLocation(e.target.value)}
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-[#5B4CF7]" />
                    </div>
                  </div>

                  {/* Wallet */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sumber Dana (Opsional)</label>
                    <div className="relative">
                      <Wallet size={14} className="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                      <select value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)}
                        className="w-full appearance-none bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-7 sm:pr-8 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main transition-all focus:border-[#5B4CF7] cursor-pointer">
                        <option value="">Tidak memotong saldo</option>
                        {wallets.map((w) => (<option key={w.id} value={w.id}>{w.name} ({formatRp(w.balance)})</option>))}
                      </select>
                      <ChevronDown size={14} className="absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                    </div>
                  </div>

                  {/* Smart Summary Card - Manual */}
                  {(parseFloat(purchasePrice) > 0 && parseFloat(estimatedValue) > 0) && (() => {
                    const q = parseFloat(quantity) || 1;
                    const buyTotal = (parseFloat(purchasePrice) || 0) * q;
                    const est = parseFloat(estimatedValue) || 0;
                    const diff = est - buyTotal;
                    const pct = buyTotal > 0 ? (diff / buyTotal) * 100 : 0;
                    const isProfit = diff >= 0;
                    return (
                      <div className="bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl p-3 sm:p-4 space-y-1.5 sm:space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] sm:text-xs text-text-muted font-semibold">Total Modal: <strong className="text-text-main">{formatRp(buyTotal)}</strong></span>
                          <span className={cn('text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 rounded', isProfit ? 'text-emerald-500 bg-emerald-500/10' : 'text-rose-500 bg-rose-500/10')}>
                            {isProfit ? '+' : ''}{pct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 sm:py-3.5 bg-[#5B4CF7] hover:bg-[#4A3DE6] disabled:bg-slate-700 text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider transition-all shadow-md shadow-[#5B4CF7]/20 active:scale-95 mt-1 sm:mt-2"
              >
                {isSubmitting ? 'Menyimpan...' : '💾 Simpan Aset'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Yield Modal */}
      {isYieldModalOpen && activeAsset && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in"
            onClick={() => setIsYieldModalOpen(false)}
          />
          <div className="relative w-full max-w-xs sm:max-w-md md:max-w-lg bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 md:p-8 animate-in zoom-in-95 max-h-[90vh] flex flex-col overflow-y-auto">
            <div className="flex justify-between items-center mb-3 sm:mb-5 shrink-0">
              <h2 className="text-base sm:text-xl font-black text-text-main tracking-tight">
                Catat Keuntungan
              </h2>
              <button
                onClick={() => setIsYieldModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleYieldSubmit} className="space-y-3 sm:space-y-4">
              <div className="bg-emerald-500/5 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-emerald-500/10 text-center">
                <p className="text-[10px] sm:text-xs font-black text-emerald-500 uppercase tracking-wider mb-1">
                  Jumlah Untung / Deviden
                </p>
                <input
                  type="number"
                  value={yieldAmount}
                  onChange={(e) => setYieldAmount(e.target.value)}
                  required
                  className="w-full bg-transparent outline-none text-2xl sm:text-3xl font-black text-emerald-500 text-center"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">
                  Masuk ke Dompet
                </label>
                <select
                  value={yieldWalletId}
                  onChange={(e) => setYieldWalletId(e.target.value)}
                  required
                  className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 font-bold text-text-main outline-none focus:border-primary text-xs sm:text-sm"
                >
                  <option value="">Pilih dompet...</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 sm:py-3.5 bg-emerald-500 text-white rounded-xl sm:rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider shadow-md shadow-emerald-500/20 active:scale-95 mt-1 sm:mt-2"
              >
                Konfirmasi Keuntungan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      {isWithdrawModalOpen && activeAsset && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in"
            onClick={() => setIsWithdrawModalOpen(false)}
          />
          <div className="relative w-full max-w-xs sm:max-w-md md:max-w-lg bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 md:p-8 animate-in zoom-in-95 max-h-[90vh] flex flex-col overflow-y-auto">
            <div className="flex justify-between items-center mb-3 sm:mb-5 shrink-0">
              <h2 className="text-base sm:text-xl font-black text-text-main tracking-tight">
                Tarik Modal
              </h2>
              <button
                onClick={() => setIsWithdrawModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleWithdrawSubmit} className="space-y-3 sm:space-y-4">
              <div className="bg-rose-500/5 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-rose-500/10 text-center">
                <p className="text-[10px] sm:text-xs font-black text-rose-500 uppercase tracking-wider mb-1">
                  Uang Masuk Dompet (Rp)
                </p>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  required
                  className="w-full bg-transparent outline-none text-2xl sm:text-3xl font-black text-rose-500 text-center"
                  placeholder="0"
                />
              </div>

              {activeAsset.type === "market" && (
                <div className="bg-card-border/30 p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl">
                  <p className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1">
                    Jumlah {activeAsset.unit_type || "Unit"} Dijual
                  </p>
                  <input
                    type="number"
                    step="0.00000001"
                    value={withdrawQuantity}
                    onChange={(e) => setWithdrawQuantity(e.target.value)}
                    required
                    className="w-full bg-body p-2 sm:p-3 rounded-lg sm:rounded-xl border border-card-border text-text-main text-xs sm:text-sm font-bold focus:outline-none focus:border-brand"
                    placeholder="Contoh: 0.5"
                  />
                  <p className="text-[9px] sm:text-[10px] text-text-muted mt-1">
                    Total unit saat ini: {activeAsset.quantity}
                  </p>
                </div>
              )}

              <div>
                <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">
                  Dompet
                </label>
                <select
                  value={withdrawWalletId}
                  onChange={(e) => setWithdrawWalletId(e.target.value)}
                  required
                  className="w-full bg-body p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-card-border text-text-main text-xs sm:text-sm font-bold focus:outline-none focus:border-brand appearance-none"
                >
                  <option value="">-- Pilih --</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={withdrawDate}
                  onChange={(e) => setWithdrawDate(e.target.value)}
                  required
                  className="w-full bg-body p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-card-border text-text-main text-xs sm:text-sm font-bold focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">
                  Keterangan (Opsional)
                </label>
                <input
                  type="text"
                  value={withdrawDesc}
                  onChange={(e) => setWithdrawDesc(e.target.value)}
                  className="w-full bg-body p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-card-border text-text-main text-xs sm:text-sm font-bold focus:outline-none focus:border-brand"
                  placeholder="Contoh: Jual sebagian saham"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 sm:py-3.5 bg-rose-500 text-white rounded-xl sm:rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider shadow-md shadow-rose-500/20 active:scale-95 mt-1 sm:mt-2"
              >
                Konfirmasi Penarikan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Assets;
