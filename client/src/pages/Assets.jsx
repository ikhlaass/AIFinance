import React, { useState, useEffect, useCallback } from "react";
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
  MapPin,
  Handshake,
  Coins,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Skeleton } from "../components/Skeleton";
import { formatRp } from "../lib/format";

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

  const fetchInitialData = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    fetchInitialData();
    const handleOpenModal = () => setIsModalOpen(true);
    document.addEventListener("open-asset-modal", handleOpenModal);
    return () =>
      document.removeEventListener("open-asset-modal", handleOpenModal);
  }, [fetchInitialData]);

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
    const label = isMarket ? "Live Market" : "Aset Statis";
    const tone = isMarket
      ? "bg-[#3B82F6]/12 text-[#2563EB] border-[#3B82F6]/20"
      : "bg-[#F58220]/12 text-[#C25313] border-[#F58220]/20";
    const badgeCircle = isMarket
      ? "bg-gradient-to-br from-[#60A5FA] to-[#2563EB] text-white"
      : "bg-gradient-to-br from-[#FDBA74] to-[#EA580C] text-white";
    const dot = isMarket ? "bg-[#3B82F6]" : "bg-[#F58220]";
    const subtitle = isMarket
      ? "Harga terhubung live ke bursa pasar"
      : "Nilai berdasarkan perjanjian / kepemilikan fisik";
    return { label, tone, badgeCircle, dot, subtitle, isMarket };
  };

  const getTickerBadgeLabel = (asset) => {
    if (!asset?.ticker)
      return (asset?.name || "").substring(0, 2).toUpperCase();

    const ticker = String(asset.ticker).toUpperCase();
    if (ticker.includes("-")) return ticker.split("-")[0];
    if (ticker.includes(".")) return ticker.split(".")[0];
    return ticker.length > 6 ? ticker.substring(0, 6) : ticker;
  };

  const marketAssets = assets.filter((asset) => asset.type === "market");
  const staticAssets = assets.filter((asset) => asset.type !== "market");

  const totalMarketValue = marketAssets.reduce(
    (acc, asset) =>
      acc + Number(asset.current_value || asset.total_value || 0),
    0,
  );

  const totalStaticValue = staticAssets.reduce(
    (acc, asset) => acc + Number(asset.total_value || 0),
    0,
  );

  const totalVisibleValue = totalMarketValue + totalStaticValue;
  const marketPct =
    totalVisibleValue > 0 ? (totalMarketValue / totalVisibleValue) * 100 : 0;
  const staticPct =
    totalVisibleValue > 0 ? (totalStaticValue / totalVisibleValue) * 100 : 0;

  const totalPortfolioValue = assets.reduce(
    (acc, curr) => acc + Number(curr.current_value || curr.total_value),
    0,
  );

  return (
    <div className="space-y-4 sm:space-y-6 pb-24 animate-in fade-in duration-500 font-sans">
      {/* Bento KPI Strip (Butter-Yellow Hero + Sky Blue Market + Mint Static) */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 items-stretch">
        {/* Hero Portfolio Card */}
        <article className="col-span-2 lg:col-span-1 bento-hero-card relative overflow-hidden rounded-[1.35rem] p-4 sm:p-5 flex flex-col justify-between min-h-[142px]">
          <div className="pointer-events-none absolute -top-6 -right-4 w-28 h-28 rounded-full bg-white/45 blur-xl" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] bento-hero-muted">
                Total Nilai Portofolio
              </p>
              <h2
                className="mt-1 text-2xl sm:text-[1.65rem] font-extrabold tracking-tight tabular-nums whitespace-nowrap truncate"
                title={formatRp(totalPortfolioValue)}
              >
                {formatRp(totalPortfolioValue)}
              </h2>
            </div>
            <button
              type="button"
              onClick={refreshPrices}
              disabled={isRefreshing}
              title="Refresh harga pasar"
              aria-label="Refresh harga pasar"
              className="bento-hero-arrow w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105 cursor-pointer"
            >
              <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            </button>
          </div>

          <div className="relative z-10 mt-3 flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center rounded-full bg-[#22C55E] text-white px-2.5 py-0.5 text-[10px] font-bold">
              {assets.length} Aset Aktif
            </span>
            <span className="bento-hero-pill inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold truncate max-w-[200px]">
              Sync: {formatDateTime(lastMarketSyncAt)}
            </span>
          </div>
        </article>

        {/* Aset Pasar Card (Sky Blue Wash) */}
        <article className="col-span-1 rounded-[1.35rem] border border-[#38BDF8]/30 bg-gradient-to-b from-[#FAF9F6] via-[#F2F9FF] to-[#DBEAFE] p-3.5 sm:p-5 flex flex-col justify-between min-h-[126px] sm:min-h-[142px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#0369A1] truncate">
                Aset Pasar
              </p>
              <p
                className="mt-1 text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
                title={formatRp(totalMarketValue)}
              >
                {formatRp(totalMarketValue)}
              </p>
            </div>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0 shadow-xs">
              <TrendingUp size={14} />
            </span>
          </div>

          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#0369A1]">
              <span>{marketAssets.length} aset live</span>
              <span className="tabular-nums">{marketPct.toFixed(0)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#3B82F6]/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#3B82F6] transition-all duration-500"
                style={{ width: `${marketPct}%` }}
              />
            </div>
          </div>
        </article>

        {/* Aset Statis Card (Mint Emerald Wash) */}
        <article className="col-span-1 rounded-[1.35rem] border border-[#34D399]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F3FCF7] to-[#D1FAE5] p-3.5 sm:p-5 flex flex-col justify-between min-h-[126px] sm:min-h-[142px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#065F46] truncate">
                Aset Statis
              </p>
              <p
                className="mt-1 text-base sm:text-2xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
                title={formatRp(totalStaticValue)}
              >
                {formatRp(totalStaticValue)}
              </p>
            </div>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Briefcase size={14} />
            </span>
          </div>

          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#065F46]">
              <span>{staticAssets.length} aset kontrak</span>
              <span className="tabular-nums">{staticPct.toFixed(0)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#22C55E]/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#22C55E] transition-all duration-500"
                style={{ width: `${staticPct}%` }}
              />
            </div>
          </div>
        </article>
      </section>

      {/* Grid Content */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-[190px] rounded-card" />
            ))}
          </div>
        ) : assets.length === 0 ? (
          <div className="surface-card-lg flex flex-col items-center justify-center py-20 text-center">
            <div className="w-14 h-14 rounded-full bg-card-alt flex items-center justify-center mb-3">
              <Coins size={24} className="text-text-muted" />
            </div>
            <p className="text-sm font-bold text-text-main">
              Belum ada aset tercatat
            </p>
            <p className="text-xs text-text-muted mt-1">
              Tambahkan saham, kripto, emas, atau properti untuk memantau kekayaan Anda.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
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
                <article
                  key={asset.id}
                  className="surface-card-lg p-4 sm:p-5 flex flex-col justify-between gap-4 group"
                >
                  {/* Card Top: Circle Badge + Asset Name + ROI Pill */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          "w-11 h-11 rounded-full flex items-center justify-center font-extrabold text-[11px] tracking-tight uppercase shrink-0 shadow-xs",
                          meta.badgeCircle,
                        )}
                        title={asset.ticker || asset.name}
                      >
                        <span className="whitespace-nowrap leading-none">
                          {getTickerBadgeLabel(asset)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <h3
                          className="font-extrabold text-text-main text-sm sm:text-base leading-tight truncate"
                          title={asset.name}
                        >
                          {asset.name}
                        </h3>
                        <p className="text-[11px] text-text-muted font-semibold mt-0.5 truncate">
                          {asset.broker || "Personal"} • {Number(asset.quantity || 0).toLocaleString("id-ID")} {asset.unit_type || "Unit"}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 tabular-nums",
                        isProfit
                          ? "bg-[#22C55E]/15 text-[#15803D]"
                          : "bg-[#EC4899]/15 text-[#BE185D]",
                      )}
                    >
                      {isProfit ? (
                        <TrendingUp size={11} />
                      ) : (
                        <TrendingDown size={11} />
                      )}
                      {roiPercent >= 0 ? "+" : ""}
                      {roiPercent.toFixed(1)}%
                    </span>
                  </div>

                  {/* Card Middle: Value & Status Pill */}
                  <div className="rounded-2xl bg-card-alt/75 border border-card-border px-3.5 py-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] text-text-muted font-bold uppercase tracking-wider">
                        {asset.type === "market"
                          ? "Nilai Pasar"
                          : "Nilai Aset"}
                      </p>
                      <h4 className="text-lg sm:text-xl font-extrabold text-text-main tracking-tight leading-tight whitespace-nowrap tabular-nums mt-0.5">
                        {formatRp(currentVal)}
                      </h4>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold",
                          meta.tone,
                        )}
                      >
                        <span className={cn("w-1.5 h-1.5 rounded-full", meta.dot)} />
                        {meta.label}
                      </span>
                      <p className="text-[10px] text-text-muted font-semibold mt-1 tabular-nums">
                        Yield: {formatRp(totalReturn)}
                      </p>
                    </div>
                  </div>

                  {/* Card Bottom: Clear Always-Accessible Actions */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-card-border/70">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAsset(asset);
                          setIsWithdrawModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#EC4899]/12 text-[#BE185D] hover:bg-[#EC4899] hover:text-white rounded-full transition-all text-[11px] font-bold cursor-pointer"
                        title="Jual atau tarik sebagian/seluruh aset ke dompet"
                      >
                        <Minus size={11} />
                        Tarik
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAsset(asset);
                          setIsYieldModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#22C55E]/14 text-[#15803D] hover:bg-[#22C55E] hover:text-white rounded-full transition-all text-[11px] font-bold cursor-pointer"
                        title={
                          asset.type === "market"
                            ? "Catat dividen tunai / bunga staking yang masuk ke dompet"
                            : "Catat uang sewa / bagi hasil tunai yang masuk ke dompet"
                        }
                      >
                        <Plus size={11} />
                        {asset.type === "market" ? "Dividen" : "Bagi Hasil"}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(asset.id)}
                      className="p-2 rounded-full text-text-muted hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Hapus aset dari portofolio"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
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
                    priceSource === 'api' ? 'bg-brand text-white shadow-md shadow-brand/25' : 'text-text-muted hover:text-text-main')}>
                  <RefreshCw size={13} className="shrink-0" /> <span className="truncate">Harga Otomatis</span>
                </button>
                <button type="button" onClick={() => { setPriceSource('manual'); setTicker(''); setSelectedTickerInfo(null); }}
                  className={cn('flex-1 py-1.5 sm:py-2.5 px-2 sm:px-4 rounded-lg sm:rounded-xl text-[11px] sm:text-xs md:text-sm font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 sm:gap-2',
                    priceSource === 'manual' ? 'bg-brand text-white shadow-md shadow-brand/25' : 'text-text-muted hover:text-text-main')}>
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
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-3 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-brand transition-colors"
                      />

                      {showTickerSuggestions && ticker.trim() && (
                        <div className="absolute z-30 left-0 right-0 mt-1 max-h-52 overflow-y-auto rounded-xl sm:rounded-2xl border border-card-border bg-card shadow-2xl p-1.5 space-y-0.5">
                          {isSearchingTicker && (
                            <div className="flex items-center gap-2 px-3 py-2 sm:py-2.5">
                              <RefreshCw size={12} className="animate-spin text-brand" />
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
                              className="w-full text-left px-3 py-2 sm:py-2.5 rounded-lg sm:rounded-xl hover:bg-brand/5 transition-colors flex items-center gap-2.5 group"
                            >
                              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-brand/10 flex items-center justify-center shrink-0">
                                <span className="text-[9px] sm:text-[10px] font-black text-brand">{String(item.symbol).substring(0,3)}</span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-sm font-black text-text-main truncate">{item.symbol}</p>
                                <p className="text-[10px] sm:text-xs text-text-muted font-medium truncate">{item.name}</p>
                              </div>
                              <span className="text-[8px] sm:text-[9px] font-bold text-brand bg-brand/10 px-1.5 sm:px-2 py-0.5 rounded uppercase shrink-0">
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
                    <div className="bg-brand/5 border border-brand/15 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                      <div className="flex items-center gap-2.5 sm:gap-3">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-brand/15 flex items-center justify-center shrink-0">
                          <span className="text-[10px] sm:text-xs font-black text-brand">{String(selectedTickerInfo.symbol).substring(0,4)}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-black text-text-main text-xs sm:text-sm truncate">{selectedTickerInfo.symbol}</p>
                          <p className="text-[10px] sm:text-xs text-text-muted font-medium truncate">{selectedTickerInfo.name}</p>
                        </div>
                        <span className="text-[8px] sm:text-[9px] font-black text-brand bg-brand/10 px-2 sm:px-2.5 py-0.5 rounded-full uppercase shrink-0">
                          {selectedTickerInfo.exchange}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Nama Aset */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Nama Aset</label>
                    <input type="text" placeholder="Otomatis terisi, atau ubah manual" value={name} onChange={(e) => setName(e.target.value)}
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-brand" />
                  </div>

                  {/* Jumlah */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Jumlah</label>
                    <input type="number" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} required placeholder="1"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-brand" />
                  </div>

                  {/* Harga Beli / Unit */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Harga Beli / Unit</label>
                    <input type="number" step="any" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required placeholder="Per unit"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-brand" />
                  </div>

                  {/* Tanggal Beli */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tanggal Beli</label>
                    <div className="relative">
                      <Calendar size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-brand" />
                      <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-brand" />
                    </div>
                  </div>

                  {/* Broker (Opsional) */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Broker (Opsional)</label>
                    <div className="relative">
                      <Building2 size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                      <input type="text" placeholder="Stockbit..." value={broker} onChange={(e) => setBroker(e.target.value)}
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-brand" />
                    </div>
                  </div>

                  {/* Wallet */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sumber Dana (Opsional)</label>
                    <div className="relative">
                      <Wallet size={14} className="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                      <select value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)}
                        className="w-full appearance-none bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-7 sm:pr-8 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main transition-all focus:border-brand cursor-pointer">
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
                              ? 'bg-brand text-white border-brand shadow-sm'
                              : 'bg-slate-500/5 text-text-muted border-card-border hover:border-brand/40')}>
                          <span>{cat.icon}</span> {cat.key}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Nama Aset */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Nama Aset *</label>
                    <input type="text" placeholder="Rumah Bandung / Avanza 2020" value={name} onChange={(e) => setName(e.target.value)} required
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-brand" />
                  </div>

                  {/* Jumlah */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Jumlah</label>
                    <input type="number" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} required placeholder="1"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-brand" />
                  </div>

                  {/* Harga Beli (Rp) */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Harga Beli (Rp)</label>
                    <input type="number" step="any" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required placeholder="0"
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-brand" />
                  </div>

                  {/* Estimasi Nilai Saat Ini */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Estimasi Nilai Saat Ini (Rp) *</label>
                    <input type="number" step="any" placeholder="Nilai perkiraan sekarang" value={estimatedValue}
                      onChange={(e) => setEstimatedValue(e.target.value)} required
                      className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main focus:border-brand" />
                  </div>

                  {/* Tanggal Beli */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tanggal Beli</label>
                    <div className="relative">
                      <Calendar size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-brand" />
                      <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-brand" />
                    </div>
                  </div>

                  {/* Lokasi (Opsional) */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Lokasi (Opsional)</label>
                    <div className="relative">
                      <MapPin size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                      <input type="text" placeholder="Bandung..." value={location} onChange={(e) => setLocation(e.target.value)}
                        className="w-full bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none text-xs sm:text-sm font-bold text-text-main focus:border-brand" />
                    </div>
                  </div>

                  {/* Wallet */}
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sumber Dana (Opsional)</label>
                    <div className="relative">
                      <Wallet size={14} className="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                      <select value={selectedWalletId} onChange={(e) => setSelectedWalletId(e.target.value)}
                        className="w-full appearance-none bg-slate-500/5 border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-7 sm:pr-8 py-2 sm:py-2.5 outline-none font-bold text-xs sm:text-sm text-text-main transition-all focus:border-brand cursor-pointer">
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
                className="w-full py-2.5 sm:py-3.5 bg-brand hover:brightness-110 disabled:bg-slate-700 text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider transition-all shadow-md shadow-brand/20 active:scale-95 mt-1 sm:mt-2"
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
            <div className="flex justify-between items-center mb-3 sm:mb-4 shrink-0">
              <div>
                <h2 className="text-base sm:text-xl font-black text-text-main tracking-tight">
                  {activeAsset.type === "market"
                    ? "Catat Dividen / Yield"
                    : "Catat Bagi Hasil / Sewa"}
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted font-bold">
                  {activeAsset.name} ({activeAsset.broker || "Portofolio"})
                </p>
              </div>
              <button
                onClick={() => setIsYieldModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Explanatory note so user knows what this is for */}
            <div className="mb-3.5 p-3 rounded-xl sm:rounded-2xl bg-brand/5 border border-brand/20 text-xs flex items-start gap-2.5">
              <Info size={16} className="text-brand shrink-0 mt-0.5" />
              <p className="text-[11px] text-text-soft leading-relaxed font-medium">
                {activeAsset.type === "market"
                  ? "Gunakan ini untuk mencatat dividen saham atau bunga staking tunai yang cair ke rekening. Kenaikan harga pasar koin/saham sudah otomatis dihitung sistem."
                  : "Gunakan ini untuk mencatat uang sewa properti atau bagi hasil bisnis yang masuk ke dompet Anda."}
              </p>
            </div>

            <form onSubmit={handleYieldSubmit} className="space-y-3 sm:space-y-4">
              <div className="bg-emerald-500/5 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-emerald-500/10 text-center">
                <p className="text-[10px] sm:text-xs font-black text-emerald-500 uppercase tracking-wider mb-1">
                  {activeAsset.type === "market"
                    ? "Jumlah Dividen / Yield Cair (Rp)"
                    : "Jumlah Bagi Hasil / Sewa (Rp)"}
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
                className="w-full py-2.5 sm:py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl sm:rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider shadow-md shadow-emerald-500/20 active:scale-95 mt-1 sm:mt-2 transition-all cursor-pointer"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan Masuk ke Dompet"}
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
            <div className="flex justify-between items-center mb-3 sm:mb-4 shrink-0">
              <div>
                <h2 className="text-base sm:text-xl font-black text-text-main tracking-tight">
                  Jual / Tarik Aset
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted font-bold">
                  {activeAsset.name} ({activeAsset.broker || "Portofolio"})
                </p>
              </div>
              <button
                onClick={() => setIsWithdrawModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mb-3.5 p-3 rounded-xl sm:rounded-2xl bg-rose-500/5 border border-rose-500/15 text-xs flex items-start gap-2.5">
              <Info size={16} className="text-rose-500 shrink-0 mt-0.5" />
              <p className="text-[11px] text-text-soft leading-relaxed font-medium">
                Cairkan dana hasil penjualan sebagian/seluruh aset. Uang akan masuk ke dompet dan unit aset di portofolio Anda akan berkurang.
              </p>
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
