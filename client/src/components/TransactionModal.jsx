import React, { useState, useEffect } from "react";
import { formatRp } from "../lib/format";
import {
  X,
  Calendar,
  DollarSign,
  Tag,
  FileText,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const EXPENSE_CATEGORIES = [
  "Makanan",
  "Transport",
  "Belanja",
  "Tagihan",
  "Hiburan",
  "Kesehatan",
];

const INCOME_CATEGORIES = [
  "Gaji",
  "Freelance",
  "Investasi",
  "Bonus",
  "Bisnis",
  "Lainnya",
];

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000, 250000, 500000];

const TransactionModal = ({ isOpen, onClose, onFinish, transactionToEdit }) => {
  const [wallets, setWallets] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // Form State
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [walletId, setWalletId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);

  useEffect(() => {
    if (isOpen) {
      fetch("/api/wallets")
        .then((res) => res.json())
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setWallets(list);
          if (list.length > 0 && !transactionToEdit) setWalletId(list[0].id);
        })
        .catch(console.error);
    }
  }, [isOpen, transactionToEdit]);

  // Efek memori saat modal dibuka atau edit diklik
  useEffect(() => {
    if (isOpen && transactionToEdit) {
      setType(transactionToEdit.type || "expense");
      setAmount(transactionToEdit.amount ? String(transactionToEdit.amount) : "");
      setCategory(transactionToEdit.category || "");
      setDescription(transactionToEdit.description || "");
      setWalletId(transactionToEdit.wallet_id || "");
      if (transactionToEdit.date) {
        setDate(transactionToEdit.date.split("T")[0]);
      }
    } else if (isOpen) {
      setType("expense");
      setAmount("");
      setCategory("");
      setDescription("");
      setDate(new Date().toISOString().split("T")[0]);
    }
  }, [isOpen, transactionToEdit]);

  if (!isOpen) return null;

  const quickCategories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleQuickAddAmount = (addValue) => {
    const current = Number(amount) || 0;
    setAmount(String(current + addValue));
  };

  const formattedAmountPreview = amount && Number(amount) > 0
    ? formatRp(amount)
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!amount || !category || !walletId) return alert("Mohon lengkapi nominal, kategori, dan dompet!");

    setIsLoading(true);
    try {
      const payload = {
        type,
        amount: parseFloat(amount),
        category,
        description,
        wallet_id: walletId,
        transaction_date: date,
      };
      const url = transactionToEdit
        ? `/api/transactions/${transactionToEdit.id}`
        : "/api/transactions";
      const method = transactionToEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Gagal menyimpan transaksi");
      onFinish(); // Callback to refresh data
      onClose(); // Close modal
    } catch (error) {
      console.error(error);
      alert("Gagal menyimpan transaksi");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-md transition-opacity animate-in fade-in duration-300"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-md sm:max-w-lg bg-card rounded-2xl sm:rounded-3xl border border-card-border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col z-10">
        {/* Header */}
        <div className="flex justify-between items-center px-4 py-3.5 sm:px-6 sm:py-4 border-b border-card-border/60 shrink-0 bg-card-bg-alt/40">
          <div>
            <h2 className="text-base sm:text-lg font-black text-text-main flex items-center gap-2">
              <span>{transactionToEdit ? "Edit Transaksi" : "Catat Transaksi"}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand/10 text-brand">
                Manual
              </span>
            </h2>
            <p className="text-[10px] sm:text-xs text-text-muted font-medium">
              Kelola arus kas dengan mudah & teratur
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-card border border-card-border/60 text-text-muted hover:text-rose-500 hover:border-rose-500/30 transition-all cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1 custom-scrollbar"
        >
          {/* Segmented Type Selector */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-card-bg-alt border border-card-border/80">
            <button
              type="button"
              onClick={() => setType("expense")}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl transition-all text-xs sm:text-sm font-black tracking-wide",
                type === "expense"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/25"
                  : "text-text-muted hover:text-text-main"
              )}
            >
              <ArrowDownRight size={16} className="shrink-0 stroke-[2.5]" />
              <span>Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => setType("income")}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl transition-all text-xs sm:text-sm font-black tracking-wide",
                type === "income"
                  ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/25"
                  : "text-text-muted hover:text-text-main"
              )}
            >
              <ArrowUpRight size={16} className="shrink-0 stroke-[2.5]" />
              <span>Pemasukan</span>
            </button>
          </div>

          {/* Amount Field with Quick Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider">
                Nominal (Rp)
              </label>
              {formattedAmountPreview && (
                <span className="text-xs sm:text-sm font-black text-brand tabular-nums">
                  {formattedAmountPreview}
                </span>
              )}
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-text-muted">
                Rp
              </span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                required
                min="1"
                step="any"
                className="w-full bg-card-bg-alt border border-card-border text-text-main text-base sm:text-xl rounded-xl sm:rounded-2xl pl-11 pr-4 py-2.5 sm:py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all font-black tracking-tight"
              />
            </div>

            {/* Quick Amount Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] font-bold text-text-muted mr-1">Cepat:</span>
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAddAmount(val)}
                  className="text-[10px] sm:text-[11px] font-bold px-2 py-1 rounded-lg bg-card-bg-alt border border-card-border hover:border-brand/50 hover:text-brand text-text-soft transition-all active:scale-95"
                >
                  +{val >= 1000 ? `${val / 1000}rb` : val}
                </button>
              ))}
              {amount && (
                <button
                  type="button"
                  onClick={() => setAmount("")}
                  className="text-[10px] font-bold px-2 py-1 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 hover:bg-rose-500/20 transition-all ml-auto"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Category Input + Quick Suggestion Pills */}
          <div className="space-y-1.5">
            <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider block">
              Kategori
            </label>
            <div className="relative">
              <Tag
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Pilih di bawah atau ketik manual..."
                required
                className="w-full bg-card-bg-alt border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-9 pr-3 py-2.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all font-medium"
              />
            </div>

            {/* Quick Categories */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {quickCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={cn(
                    "text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-all active:scale-95",
                    category === cat
                      ? "bg-brand text-white border-brand shadow-sm"
                      : "bg-card-bg-alt border-card-border text-text-soft hover:border-brand/40 hover:text-brand"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider block">
              Catatan / Deskripsi (Opsional)
            </label>
            <div className="relative">
              <FileText
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Cth: Kopi sore, Makan siang bareng tim"
                className="w-full bg-card-bg-alt border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-9 pr-3 py-2.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all font-medium"
              />
            </div>
          </div>

          {/* Wallet & Date in 2 columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Wallet Selection */}
            <div className="space-y-1.5">
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider block">
                Dompet
              </label>
              <div className="relative">
                <CreditCard
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                />
                <select
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  required
                  className="w-full bg-card-bg-alt border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-9 pr-8 py-2.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all font-medium appearance-none cursor-pointer"
                >
                  <option value="" disabled>
                    Pilih Dompet...
                  </option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                />
              </div>
            </div>

            {/* Date Selection */}
            <div className="space-y-1.5">
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider block">
                Tanggal
              </label>
              <div className="relative">
                <Calendar
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full bg-card-bg-alt border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-9 pr-3 py-2.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all font-medium appearance-none cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 sm:py-3.5 bg-brand hover:brightness-110 text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-brand/25 active:scale-[0.99] disabled:opacity-50 mt-2 cursor-pointer"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Menyimpan...
              </span>
            ) : (
              <span>{transactionToEdit ? "Perbarui Transaksi" : "Simpan Transaksi"}</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default TransactionModal;
