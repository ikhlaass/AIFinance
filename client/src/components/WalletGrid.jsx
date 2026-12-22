import React, { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Trash2,
  Wallet,
  X,
  CreditCard,
  Banknote,
  Coins,
  Building2,
  Smartphone,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatRp } from "../lib/format";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const COMMON_WALLET_NAMES = [
  "BCA",
  "Mandiri",
  "BRI",
  "BNI",
  "Bank Jago",
  "SeaBank",
  "GoPay",
  "OVO",
  "DANA",
  "Tunai (Cash)",
];

const getWalletIcon = (name) => {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("cash") || lower.includes("tunai") || lower.includes("dompet")) {
    return Banknote;
  }
  if (
    lower.includes("gopay") ||
    lower.includes("ovo") ||
    lower.includes("dana") ||
    lower.includes("shopeepay") ||
    lower.includes("linkaja")
  ) {
    return Smartphone;
  }
  if (
    lower.includes("bca") ||
    lower.includes("mandiri") ||
    lower.includes("bri") ||
    lower.includes("bni") ||
    lower.includes("jago") ||
    lower.includes("seabank") ||
    lower.includes("bank")
  ) {
    return Building2;
  }
  return Wallet;
};

const WALLET_ICON_PALETTES = [
  "bg-[#3B82F6]/15 text-[#2563EB]",
  "bg-[#F58220]/15 text-[#EA580C]",
  "bg-[#22C55E]/15 text-[#16A34A]",
  "bg-[#F59E0B]/15 text-[#D97706]",
  "bg-[#EC4899]/15 text-[#DB2777]",
];

const WalletItem = ({ wallet, index = 0, onDelete, canDelete }) => {
  const isNegative = Number(wallet.balance) < 0;
  const iconTone = WALLET_ICON_PALETTES[index % WALLET_ICON_PALETTES.length];

  return (
    <div className="group relative flex items-center justify-between p-3 px-3.5 rounded-2xl bg-card-alt/80 border border-card-border hover:border-brand/40 transition-all duration-200 min-h-[60px] overflow-hidden">
      <div className="relative z-10 flex items-center gap-3 min-w-0">
        <div
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-105 shrink-0 ${iconTone}`}
        >
          {React.createElement(getWalletIcon(wallet.name), { size: 16 })}
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider truncate">
            {wallet.name}
          </span>
          <span
            className={cn(
              "text-xs sm:text-sm font-extrabold tracking-tight truncate whitespace-nowrap tabular-nums",
              isNegative ? "text-rose-500" : "text-text-main"
            )}
          >
            {formatRp(wallet.balance)}
          </span>
        </div>
      </div>

      {canDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(wallet.id);
          }}
          title="Hapus dompet"
          className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-200 p-1.5 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 rounded-lg focus:outline-none shrink-0 cursor-pointer"
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
};

const WalletGrid = ({ manage = true, compact = false }) => {
  const [wallets, setWallets] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newWalletName, setNewWalletName] = useState("");
  const [initialBalance, setInitialBalance] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchWallets = useCallback(async () => {
    try {
      const response = await fetch("/api/wallets");
      if (!response.ok) throw new Error("Gagal mengambil data dompet");
      const data = await response.json();
      setWallets(data);
    } catch (err) {
      console.error("Wallet API Error:", err.message);
    }
  }, []);

  useEffect(() => {
    fetchWallets();
    const handlePortfolioChanged = () => fetchWallets();
    document.addEventListener("portfolio-changed", handlePortfolioChanged);
    return () => document.removeEventListener("portfolio-changed", handlePortfolioChanged);
  }, [fetchWallets]);

  const handleAddWallet = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newWalletName,
          balance: parseFloat(initialBalance) || 0,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal antrian database");

      setIsModalOpen(false);
      setNewWalletName("");
      setInitialBalance("");
      fetchWallets();
    } catch (err) {
      alert("Gagal menambah dompet: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteWallet = async (id) => {
    if (
      !window.confirm(
        "Ingin menghapus dompet ini dari tampilan aktif? Transaksi lama tetap tersimpan."
      )
    )
      return;
    try {
      const walletId = String(id);
      const url = `/api/wallets/${walletId}/delete`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Server error");
      }

      fetchWallets();
    } catch (err) {
      console.error("Delete Error:", err.name, err.message);
      alert("Gagal menghapus dompet: " + err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "grid gap-2.5",
          compact
            ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-1"
            : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-4"
        )}
      >
        {manage && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2.5 p-3.5 px-4 rounded-2xl border-2 border-dashed border-card-border/90 bg-card/40 hover:border-brand/60 hover:bg-brand/5 transition-all duration-300 text-text-muted hover:text-brand group min-h-[64px] cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-card-bg-alt flex items-center justify-center group-hover:bg-brand group-hover:text-white transition-all">
              <Plus size={15} className="group-hover:rotate-90 transition-transform duration-300" />
            </div>
            <span className="text-xs font-black uppercase tracking-wider">
              Tambah Dompet
            </span>
          </button>
        )}

        {wallets.map((wallet, idx) => (
          <WalletItem
            key={wallet.id}
            wallet={wallet}
            index={idx}
            onDelete={handleDeleteWallet}
            canDelete={manage}
          />
        ))}
      </div>

      {/* CREATE WALLET MODAL */}
      {manage && isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-300"
            onClick={() => setIsModalOpen(false)}
          />
          <div className="relative w-full max-w-sm sm:max-w-md bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 animate-in zoom-in-95 duration-200 text-text-main max-h-[90vh] flex flex-col overflow-y-auto z-10 custom-scrollbar">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <div>
                <h2 className="text-base sm:text-lg font-black text-text-main">
                  Tambah Akun / Dompet
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted font-medium">
                  Bank, E-Wallet, atau Tunai
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-xl bg-card border border-card-border/60 text-text-muted hover:text-rose-500 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddWallet} className="space-y-4">
              <div>
                <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5 block">
                  Nama Dompet / Rekening
                </label>
                <input
                  type="text"
                  placeholder="e.g. BCA, GoPay, Tunai"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  required
                  className="w-full bg-card-bg-alt border border-card-border rounded-xl px-3.5 py-2.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 font-bold text-text-main transition-all text-xs sm:text-sm"
                />

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {COMMON_WALLET_NAMES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNewWalletName(preset)}
                      className={cn(
                        "text-[10px] font-bold px-2 py-1 rounded-lg border transition-all active:scale-95",
                        newWalletName === preset
                          ? "bg-brand text-white border-brand"
                          : "bg-card-bg-alt border-card-border text-text-soft hover:border-brand/40 hover:text-brand"
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5 block">
                  Saldo Awal (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted font-bold text-xs sm:text-sm">
                    Rp
                  </span>
                  <input
                    type="number"
                    placeholder="0"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value)}
                    className="w-full bg-card-bg-alt border border-card-border rounded-xl pl-10 pr-3.5 py-2.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 font-bold text-text-main transition-all text-xs sm:text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-brand hover:brightness-110 text-white rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider transition-all shadow-lg shadow-brand/25 flex items-center justify-center gap-2 active:scale-95 cursor-pointer mt-2"
              >
                <Plus size={16} />
                {isSubmitting ? "Mendaftarkan..." : "Konfirmasi Dompet"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default WalletGrid;
