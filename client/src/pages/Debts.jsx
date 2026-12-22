import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeDollarSign, CalendarDays, CirclePlus, CreditCard, Gauge,
  ArrowDownRight, Wallet, X, ChevronRight, ChevronLeft,
  Building2, Car, Home, Phone, ShoppingBag, User, Briefcase, HandCoins,
  ToggleLeft, ToggleRight, Trash2
} from "lucide-react";
import { SkeletonRows } from "../components/Skeleton";
import { motion, AnimatePresence } from "framer-motion";
import { formatRp, formatCompactRp } from "../lib/format";

const debtCategories = [
  { id: "mortgage", label: "KPR Rumah", icon: Home, color: "text-[#15803D]", bg: "bg-[#22C55E]/15", circle: "bg-gradient-to-br from-[#4ADE80] to-[#16A34A] text-white", border: "border-[#22C55E]/25" },
  { id: "vehicle", label: "Kredit Kendaraan", icon: Car, color: "text-[#1D4ED8]", bg: "bg-[#3B82F6]/15", circle: "bg-gradient-to-br from-[#60A5FA] to-[#2563EB] text-white", border: "border-[#3B82F6]/25" },
  { id: "credit-card", label: "Kartu Kredit", icon: CreditCard, color: "text-[#BE185D]", bg: "bg-[#EC4899]/15", circle: "bg-gradient-to-br from-[#F472B6] to-[#DB2777] text-white", border: "border-[#EC4899]/25" },
  { id: "paylater", label: "PayLater", icon: ShoppingBag, color: "text-[#C25313]", bg: "bg-[#F58220]/15", circle: "bg-gradient-to-br from-[#FDBA74] to-[#EA580C] text-white", border: "border-[#F58220]/25" },
  { id: "bank-loan", label: "Pinjaman Bank", icon: Building2, color: "text-[#0369A1]", bg: "bg-[#38BDF8]/15", circle: "bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-white", border: "border-[#38BDF8]/25" },
  { id: "personal", label: "Pinjaman Teman", icon: User, color: "text-[#0F766E]", bg: "bg-[#14B8A6]/15", circle: "bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] text-white", border: "border-[#14B8A6]/25" },
  { id: "business", label: "Pinjaman Usaha", icon: Briefcase, color: "text-[#0E7490]", bg: "bg-[#06B6D4]/15", circle: "bg-gradient-to-br from-[#22D3EE] to-[#0891B2] text-white", border: "border-[#06B6D4]/25" },
  { id: "other", label: "Lainnya", icon: HandCoins, color: "text-text-soft", bg: "bg-card-alt", circle: "bg-gradient-to-br from-[#94A3B8] to-[#64748B] text-white", border: "border-card-border" },
];

const Debts = () => {
  const [activeTab, setActiveTab] = useState("active");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [debts, setDebts] = useState([]);
  const [installments, setInstallments] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Modal State
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  
  // Pay Installment Modal State
  const [payModalDebt, setPayModalDebt] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payWalletId, setPayWalletId] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState("");

  const [incomeAverage, setIncomeAverage] = useState(0);

  const today = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    debtType: "personal",
    name: "",
    lenderName: "",
    principal: "",
    dpAmount: "",
    interestRate: "",
    interestType: "fixed",
    tenorMonths: "12",
    startDate: today,
    dueDateDay: "",
    walletId: "",
    autoDebit: false,
    notes: "",
    isExisting: false,
    elapsedMonths: "",
  });

  const fetchDebtData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [debtsRes, installmentsRes, walletsRes, summaryRes] = await Promise.all([
        fetch("/api/debts"),
        fetch(`/api/debts/installments?limit=6`),
        fetch("/api/wallets"),
        fetch("/api/dashboard/summary"),
      ]);
      const debtsData = debtsRes.ok ? await debtsRes.json() : [];
      const installmentsData = installmentsRes.ok ? await installmentsRes.json() : [];
      const walletsData = walletsRes.ok ? await walletsRes.json() : [];
      const summaryData = summaryRes.ok ? await summaryRes.json() : null;

      setDebts(Array.isArray(debtsData) ? debtsData : []);
      setInstallments(Array.isArray(installmentsData) ? installmentsData : []);
      setWallets(Array.isArray(walletsData) ? walletsData : []);
      setIncomeAverage(Number(summaryData?.income || 0));
    } catch (error) {
      console.error("Failed to load debt data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchDebtData(); }, [fetchDebtData]);

  // Derived Stats
  const activeDebts = debts.filter(d => d.status === "active");
  const totalPrincipal = activeDebts.reduce((sum, d) => sum + (d.remaining || 0), 0);
  const totalMonthly = activeDebts.reduce((sum, d) => sum + (d.monthly || 0), 0);
  const totalPaid = debts.reduce((sum, d) => sum + (d.paid || 0), 0);
  
  // Debt to Income Ratio (using live monthly income when available)
  const dtiRatio = incomeAverage > 0 ? (totalMonthly / incomeAverage) * 100 : 0;
  const healthStatus = incomeAverage <= 0
    ? "Belum Ada Pemasukan"
    : dtiRatio < 20
      ? "Excellent"
      : dtiRatio < 35
        ? "Good"
        : dtiRatio < 50
          ? "Warning"
          : "Danger";
  const healthColor = incomeAverage <= 0
    ? "text-text-muted"
    : dtiRatio < 35
      ? "text-emerald-500"
      : dtiRatio < 50
        ? "text-orange-500"
        : "text-rose-500";

  const resetForm = useCallback(() => {
    setForm({
      debtType: "personal", name: "", lenderName: "", principal: "", dpAmount: "",
      interestRate: "", interestType: "fixed", tenorMonths: "12", startDate: today,
      dueDateDay: "", walletId: "", autoDebit: false, notes: "", isExisting: false, elapsedMonths: ""
    });
    setStep(1);
    setSubmitError("");
  }, [today]);

  const openAddModal = useCallback(() => {
    resetForm();
    setIsModalOpen(true);
  }, [resetForm]);

  useEffect(() => {
    const handleOpenModal = () => openAddModal();
    document.addEventListener("open-debt-modal", handleOpenModal);
    return () => {
      document.removeEventListener("open-debt-modal", handleOpenModal);
    };
  }, [openAddModal]);

  const updateForm = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  // Live Calculation
  const liveCalc = useMemo(() => {
    const p = Math.max(0, (Number(form.principal) || 0) - (Number(form.dpAmount) || 0));
    const rate = Number(form.interestRate) || 0;
    const t = Math.max(0, Number(form.tenorMonths) || 0);
    const mRate = rate / 12 / 100;

    let mPayment = 0;
    let totalPaid = p;

    if (t > 0) {
      if (form.interestType === 'annuity') {
        mPayment = mRate > 0 ? p * (mRate / (1 - Math.pow(1 + mRate, -t))) : p / t;
        totalPaid = mPayment * t;
      } else if (form.interestType === 'flat' || form.interestType === 'fixed') {
        const totalInt = p * mRate * t;
        mPayment = (p + totalInt) / t;
        totalPaid = p + totalInt;
      } else if (form.interestType === 'effective') {
        mPayment = (p / t) + (p * mRate);
        totalPaid = p + (p * mRate * t); // simplified estimation
      } else {
        mPayment = p / t;
        totalPaid = p;
      }
    } else {
      mPayment = 0;
      totalPaid = p;
    }

    return {
      monthly: Math.round(mPayment),
      totalInterest: Math.round(totalPaid - p),
      totalPayment: Math.round(totalPaid),
      loanAmount: p
    };
  }, [form]);

  const handleNextStep = () => {
    if (step === 1) {
      if (!form.name.trim()) return setSubmitError("Nama hutang wajib diisi.");
      setSubmitError(""); setStep(2);
    } else if (step === 2) {
      if (Number(form.principal) < 100) return setSubmitError("Total pinjaman minimal Rp 100.");
      if (Number(form.tenorMonths) < 0) return setSubmitError("Lama pinjaman tidak boleh negatif.");
      setSubmitError(""); setStep(3);
    }
  };

  const handleSubmit = async () => {
    if (form.isExisting && !Number.isInteger(Number(form.elapsedMonths))) {
      return setSubmitError("Bulan berjalan harus bilangan bulat.");
    }
    
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const payload = {
        ...form,
        principal: Number(form.principal),
        dpAmount: Number(form.dpAmount) || 0,
        annualInterestRate: Number(form.interestRate) || 0,
        tenorMonths: Number(form.tenorMonths),
        dueDateDay: Number(form.dueDateDay) || null,
        elapsedMonths: form.isExisting ? Number(form.elapsedMonths) || 0 : 0
      };

      const response = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal menyimpan hutang");

      setIsModalOpen(false);
      fetchDebtData();
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePaySubmit = async (e) => {
    e?.preventDefault();
    if (!payModalDebt || !payAmount) return;
    
    setIsPaying(true);
    setPayError("");
    try {
      const response = await fetch(`/api/debts/${payModalDebt.id}/installments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(payAmount),
          walletId: payWalletId ? Number(payWalletId) : null
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal mencatat pembayaran");

      setPayModalDebt(null);
      fetchDebtData();
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      setPayError(err.message);
    } finally {
      setIsPaying(false);
    }
  };

  const handleDeleteDebt = async (debt) => {
    if (!window.confirm(`Hapus catatan hutang "${debt.name}"? Saldo dompet dari cicilan/DP terkait akan dikembalikan.`)) {
      return;
    }
    try {
      const response = await fetch(`/api/debts/${debt.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal menghapus hutang");
      fetchDebtData();
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-24 animate-in fade-in duration-500">
      {/* Bento KPI Strip (Butter-Yellow Hero + Sky Blue Monthly + Mint Paid + Blush Rose DTI) */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        {/* Card 1: Hero Total Sisa Hutang */}
        <article className="col-span-2 sm:col-span-1 bento-hero-card relative overflow-hidden rounded-[1.35rem] p-4 sm:p-5 flex flex-col justify-between min-h-[144px]">
          <div className="pointer-events-none absolute -top-6 -right-4 w-28 h-28 rounded-full bg-white/45 blur-xl" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] bento-hero-muted">
                Total Sisa Hutang
              </p>
              <h2
                className="mt-1 text-2xl sm:text-xl 2xl:text-[1.45rem] font-extrabold tracking-tight tabular-nums whitespace-nowrap truncate"
                title={formatRp(totalPrincipal)}
              >
                {formatRp(totalPrincipal)}
              </h2>
            </div>
            <span className="bento-hero-arrow w-8 h-8 rounded-full flex items-center justify-center shrink-0">
              <CreditCard size={14} />
            </span>
          </div>

          <div className="relative z-10 mt-3 flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center rounded-full bg-[#F58220] text-white px-2.5 py-0.5 text-[10px] font-bold">
              {activeDebts.length} Aktif
            </span>
            <span className="bento-hero-pill inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold">
              {debts.filter((d) => d.status === "paid").length} Lunas
            </span>
          </div>
        </article>

        {/* Card 2: Cicilan Bulanan (Sky Blue Wash) */}
        <article className="col-span-1 rounded-[1.35rem] border border-[#38BDF8]/30 bg-gradient-to-b from-[#FAF9F6] via-[#F2F9FF] to-[#DBEAFE] p-3.5 sm:p-5 flex flex-col justify-between min-h-[126px] sm:min-h-[144px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] text-[#0369A1] truncate">
                Cicilan / Bln
              </p>
              <p
                className="mt-1 text-base sm:text-xl 2xl:text-[1.4rem] font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
                title={formatRp(totalMonthly)}
              >
                {formatCompactRp(totalMonthly)}
              </p>
            </div>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0 shadow-xs">
              <ArrowDownRight size={14} />
            </span>
          </div>
          <span className="mt-2 inline-flex w-fit items-center rounded-full bg-[#38BDF8]/20 text-[#0369A1] px-2.5 py-0.5 text-[10px] font-bold">
            Kewajiban rutin
          </span>
        </article>

        {/* Card 3: Total Sudah Dibayar (Mint Emerald Wash) */}
        <article className="col-span-1 rounded-[1.35rem] border border-[#34D399]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F3FCF7] to-[#D1FAE5] p-3.5 sm:p-5 flex flex-col justify-between min-h-[126px] sm:min-h-[144px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.08em] text-[#065F46] truncate">
                Sudah Dibayar
              </p>
              <p
                className="mt-1 text-base sm:text-xl 2xl:text-[1.4rem] font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
                title={formatRp(totalPaid)}
              >
                {formatCompactRp(totalPaid)}
              </p>
            </div>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Wallet size={14} />
            </span>
          </div>
          <span className="mt-2 inline-flex w-fit items-center rounded-full bg-[#22C55E]/20 text-[#065F46] px-2.5 py-0.5 text-[10px] font-bold">
            Terbayar
          </span>
        </article>

        {/* Card 4: DTI Ratio (Blush Rose Wash) */}
        <article className="col-span-2 sm:col-span-1 rounded-[1.35rem] border border-[#F472B6]/30 bg-gradient-to-b from-[#FAF9F6] via-[#FFF6FA] to-[#FCE7F3] p-4 sm:p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[144px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#9D174D]">
                Debt-to-Income
              </p>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tabular-nums">
                  {dtiRatio.toFixed(1)}%
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/75 ${healthColor}`}>
                  {healthStatus}
                </span>
              </div>
            </div>
            <span className="w-8 h-8 rounded-full bg-[#EC4899] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Gauge size={14} />
            </span>
          </div>

          <div className="mt-3 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-[#EC4899]/15 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  dtiRatio < 35
                    ? "bg-[#22C55E]"
                    : dtiRatio < 50
                      ? "bg-[#F58220]"
                      : "bg-[#EC4899]"
                }`}
                style={{ width: `${Math.min(100, dtiRatio)}%` }}
              />
            </div>
            <p className="text-[10px] font-semibold text-[#9D174D]/80 truncate">
              {incomeAverage > 0
                ? `${formatCompactRp(totalMonthly)} / ${formatCompactRp(incomeAverage)} pemasukan`
                : "Batas sehat ideal di bawah 35%"}
            </p>
          </div>
        </article>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 bg-card border border-card-border rounded-full p-1 shadow-[var(--shadow-card)]">
          {[
            { key: "active", label: `Hutang Aktif (${activeDebts.length})` },
            { key: "paid", label: `Lunas (${debts.filter((d) => d.status === "paid").length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTab === tab.key
                  ? "bg-[#D96B27] text-white shadow-xs"
                  : "text-text-muted hover:text-text-main"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Debt List */}
      <section className="space-y-4">
        {isLoading ? (
          <SkeletonRows count={3} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {debts
              .filter((d) => d.status === activeTab)
              .map((debt) => {
                const cat =
                  debtCategories.find((c) => c.id === debt.type) ||
                  debtCategories[7];
                const Icon = cat.icon;
                const totalPayable = Number(debt.paid || 0) + Number(debt.remaining || 0);
                const progress =
                  totalPayable > 0
                    ? Math.min(100, (Number(debt.paid || 0) / totalPayable) * 100)
                    : 0;

                return (
                  <article
                    key={debt.id}
                    className="surface-card-lg p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                  >
                    {/* Header: Colorful Circle Icon, Name & Sisa Pokok */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 shadow-xs ${cat.circle}`}
                        >
                          <Icon size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4
                            className="text-sm sm:text-base font-extrabold text-text-main leading-tight truncate"
                            title={debt.name}
                          >
                            {debt.name}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cat.bg} ${cat.color} ${cat.border}`}
                            >
                              {cat.label}
                            </span>
                            {debt.lenderName && (
                              <span className="text-[11px] font-semibold text-text-muted truncate max-w-[130px]">
                                • {debt.lenderName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-text-muted uppercase tracking-wider font-bold block">
                          Sisa Pokok
                        </span>
                        <span className="text-sm sm:text-base font-extrabold text-text-main tabular-nums block mt-0.5">
                          {formatRp(debt.remaining)}
                        </span>
                      </div>
                    </div>

                    {/* Middle Box: Cicilan & Jatuh Tempo */}
                    <div className="grid grid-cols-2 gap-3 bg-card-alt/75 rounded-2xl p-3 border border-card-border">
                      <div className="min-w-0">
                        <p className="text-[10px] text-text-muted font-bold uppercase tracking-wider">
                          Cicilan / Bulan
                        </p>
                        <p className="text-xs sm:text-sm font-extrabold text-text-main tabular-nums mt-0.5 truncate">
                          {formatRp(debt.monthly)}
                        </p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[10px] text-text-muted font-bold uppercase tracking-wider">
                          Jatuh Tempo
                        </p>
                        {debt.dueDateDay ? (
                          <p className="text-xs sm:text-sm font-extrabold text-[#D96B27] mt-0.5 inline-flex items-center justify-end gap-1">
                            <CalendarDays size={12} className="shrink-0" />
                            <span>Tgl {debt.dueDateDay}</span>
                          </p>
                        ) : (
                          <p className="text-xs sm:text-sm font-semibold text-text-muted mt-0.5">
                            -
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1.5 font-semibold">
                        <span className="text-text-muted">Progres Pelunasan</span>
                        <span className="text-text-main tabular-nums font-bold">
                          {progress.toFixed(0)}%{" "}
                          <span className="text-text-muted font-normal">
                            ({formatCompactRp(debt.paid)} lunas)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-card-alt overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#22C55E] transition-all duration-500"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="pt-2.5 border-t border-card-border/70 flex items-center justify-between gap-2">
                      <div className="text-[11px] text-text-muted font-semibold flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            debt.status === "paid" ? "bg-[#22C55E]" : "bg-[#F58220]"
                          }`}
                        />
                        <span className="truncate">
                          {debt.status === "paid"
                            ? "Lunas"
                            : debt.tenorMonths
                              ? `${debt.elapsedMonths || 0}/${debt.tenorMonths} Bln`
                              : "Cicilan Aktif"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteDebt(debt);
                          }}
                          title="Hapus hutang"
                          className="p-2 rounded-full text-text-muted hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>

                        {debt.status !== "paid" && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setPayAmount(
                                debt.monthly > 0 ? debt.monthly : debt.remaining,
                              );
                              setPayWalletId(debt.walletId || "");
                              setPayModalDebt(debt);
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-full text-xs font-bold transition-all shadow-xs active:scale-95 shrink-0 cursor-pointer"
                          >
                            <CreditCard size={13} />
                            <span>
                              {debt.monthly > 0 ? "Bayar Cicilan" : "Bayar Hutang"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}

            {debts.filter((d) => d.status === activeTab).length === 0 && (
              <div className="col-span-full surface-card-lg py-14 flex flex-col items-center text-center">
                <div className="w-14 h-14 rounded-full bg-card-alt flex items-center justify-center mb-3">
                  <CreditCard size={24} className="text-text-muted" />
                </div>
                <p className="text-text-main font-bold">
                  {activeTab === "active"
                    ? "Tidak ada hutang aktif."
                    : "Belum ada hutang yang lunas."}
                </p>
                <p className="text-xs text-text-muted mt-1">
                  Catatan hutang yang ditambahkan akan muncul di sini.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {installments.length > 0 && (
        <section className="surface-card-lg p-4 sm:p-6">
          <h3 className="text-sm sm:text-base font-extrabold text-text-main mb-3.5">
            Riwayat Pembayaran Cicilan Terbaru
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {installments.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-card-alt/75 border border-card-border"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#22C55E]/15 text-[#16A34A] flex items-center justify-center shrink-0">
                    <CreditCard size={14} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-main truncate">
                      {item.debtName}
                    </p>
                    <p className="text-[10px] text-text-muted">
                      {item.date
                        ? new Date(item.date).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "-"}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-[#16A34A] tabular-nums shrink-0">
                  {formatRp(item.amount)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ADD DEBT MODAL (Progressive Disclosure) */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
            
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md sm:max-w-lg bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
              
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 md:py-5 border-b border-card-border bg-body/30 shrink-0">
                <div>
                  <h3 className="text-base sm:text-xl font-black text-text-main tracking-tight">Tambah Hutang</h3>
                  <p className="text-[10px] sm:text-xs text-text-muted font-bold uppercase tracking-wider">Langkah {step} dari 3</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-card-border/50 flex items-center justify-center text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors">
                  <X size={16} />
                </button>
              </div>

              {/* Progress Bar */}
              <div className="h-1 w-full bg-card-border shrink-0"><div className="h-full bg-brand transition-all duration-300" style={{ width: `${(step/3)*100}%` }} /></div>

              {/* Form Body */}
              <div className="p-3.5 sm:p-6 md:p-7 overflow-y-auto custom-scrollbar flex-1">
                {submitError && <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600">{submitError}</div>}

                {/* STEP 1: Basic Info */}
                {step === 1 && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5 block">Jenis Hutang</label>
                      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                        {debtCategories.map(cat => {
                          const Icon = cat.icon;
                          const isActive = form.debtType === cat.id;
                          return (
                            <button key={cat.id} onClick={() => updateForm('debtType', cat.id)} type="button"
                              className={`flex flex-col items-center p-2 sm:p-3 rounded-xl sm:rounded-2xl border transition-all ${isActive ? 'bg-brand/10 border-brand' : 'bg-body/50 border-card-border hover:border-text-muted/30'}`}>
                              <Icon size={18} className={isActive ? 'text-brand' : 'text-text-muted'} />
                              <span className={`text-[9px] sm:text-xs font-bold mt-1 text-center truncate w-full ${isActive ? 'text-brand' : 'text-text-muted'}`}>{cat.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Nama Hutang *</label>
                      <input value={form.name} onChange={e => updateForm('name', e.target.value)} placeholder="Contoh: KPR Rumah, Kartu Kredit BCA"
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-brand text-text-main font-semibold placeholder:text-text-muted/50 text-xs sm:text-sm" />
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Pemberi Pinjaman (Bank/Institusi)</label>
                      <input value={form.lenderName} onChange={e => updateForm('lenderName', e.target.value)} placeholder="Contoh: Bank Mandiri, Shopee, Budi"
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-brand text-text-main font-semibold placeholder:text-text-muted/50 text-xs sm:text-sm" />
                    </div>
                  </motion.div>
                )}

                {/* STEP 2: Numbers */}
                {step === 2 && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Total Pinjaman *</label>
                      <div className="relative">
                        <span className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 font-bold text-text-muted text-xs sm:text-sm">Rp</span>
                        <input type="number" value={form.principal} onChange={e => updateForm('principal', e.target.value)} placeholder="0"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none focus:border-brand text-text-main font-black text-xs sm:text-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">DP / Uang Muka</label>
                      <div className="relative">
                        <span className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 font-bold text-text-muted text-xs sm:text-sm">Rp</span>
                        <input type="number" value={form.dpAmount} onChange={e => updateForm('dpAmount', e.target.value)} placeholder="0"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none focus:border-brand text-text-main font-bold text-xs sm:text-sm" />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Bunga %/Th</label>
                        <input type="number" step="0.1" value={form.interestRate} onChange={e => updateForm('interestRate', e.target.value)} placeholder="0"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2 sm:px-3 py-2 sm:py-2.5 outline-none focus:border-brand text-text-main font-bold text-xs sm:text-sm" />
                      </div>
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tipe Bunga</label>
                        <select value={form.interestType} onChange={e => updateForm('interestType', e.target.value)}
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2 sm:px-3 py-2 sm:py-2.5 outline-none focus:border-brand text-text-main font-bold appearance-none text-xs sm:text-sm">
                          <option value="fixed">Fixed</option>
                          <option value="annuity">Anuitas</option>
                          <option value="effective">Efektif</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tenor (Bln)</label>
                        <input type="number" value={form.tenorMonths} onChange={e => updateForm('tenorMonths', e.target.value)} placeholder="12"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2 sm:px-3 py-2 sm:py-2.5 outline-none focus:border-brand text-text-main font-bold text-xs sm:text-sm" />
                      </div>
                    </div>

                    {/* LIVE SMART CALCULATION */}
                    <div className="bg-brand/5 border border-brand/20 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Gauge size={14} className="text-brand" />
                        <h4 className="text-[11px] sm:text-xs font-black text-brand uppercase tracking-wider">Estimasi Cicilan</h4>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:gap-3">
                        <div>
                          <p className="text-[10px] sm:text-xs text-text-muted">Pokok Bersih</p>
                          <p className="text-xs sm:text-sm font-black text-text-main tabular-nums">{formatRp(liveCalc.loanAmount)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] sm:text-xs text-text-muted">Cicilan / Bln</p>
                          <p className="text-sm sm:text-base font-black text-brand tabular-nums">{formatRp(liveCalc.monthly)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] sm:text-xs text-text-muted">Total Bunga</p>
                          <p className="text-xs sm:text-sm font-bold text-orange-500 tabular-nums">{formatRp(liveCalc.totalInterest)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] sm:text-xs text-text-muted">Total Bayar</p>
                          <p className="text-xs sm:text-sm font-bold text-text-main tabular-nums">{formatRp(liveCalc.totalPayment)}</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 3: Settings */}
                {step === 3 && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tgl Cair</label>
                      <input type="date" value={form.startDate} onChange={e => updateForm('startDate', e.target.value)}
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 outline-none focus:border-brand text-text-main font-semibold text-xs sm:text-sm" />
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tgl Jatuh Tempo</label>
                      <input type="number" min="1" max="31" value={form.dueDateDay} onChange={e => updateForm('dueDateDay', e.target.value)} placeholder="Tgl 1-31"
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 outline-none focus:border-brand text-text-main font-semibold text-xs sm:text-sm" />
                    </div>

                    <div className="bg-body/50 border border-card-border rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-text-main">Hutang Sudah Berjalan?</p>
                        <p className="text-[9px] sm:text-xs text-text-muted">Aktifkan jika sudah dicicil sebelumnya</p>
                      </div>
                      <button type="button" onClick={() => updateForm('isExisting', !form.isExisting)}>
                        {form.isExisting ? <ToggleRight size={24} className="text-brand" /> : <ToggleLeft size={24} className="text-text-muted" />}
                      </button>
                    </div>

                    {form.isExisting && (
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sudah Dicicil Berapa Bulan?</label>
                        <input type="number" value={form.elapsedMonths} onChange={e => updateForm('elapsedMonths', e.target.value)} placeholder="0"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-brand text-text-main font-semibold text-xs sm:text-sm" />
                      </div>
                    )}

                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Bayar Otomatis dari Dompet? (Opsional)</label>
                      <select value={form.walletId} onChange={e => updateForm('walletId', e.target.value)}
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-brand text-text-main font-semibold appearance-none text-xs sm:text-sm">
                        <option value="">Jangan potong otomatis</option>
                        {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Catatan (Opsional)</label>
                      <textarea value={form.notes} onChange={e => updateForm('notes', e.target.value)} placeholder="Catatan pinjaman..." rows={2}
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-brand text-text-main font-medium resize-none text-xs sm:text-sm" />
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="px-4 py-2.5 sm:px-6 sm:py-4 border-t border-card-border flex items-center justify-between bg-body/30 shrink-0">
                {step > 1 ? (
                  <button onClick={() => setStep(step - 1)} className="flex items-center gap-1 px-3 py-2 text-text-muted hover:text-text-main text-xs sm:text-sm font-bold transition-colors">
                    <ChevronLeft size={14} /> Kembali
                  </button>
                ) : <div />}
                
                {step < 3 ? (
                  <button onClick={handleNextStep} className="flex items-center gap-1 px-4 sm:px-5 py-2 sm:py-2.5 bg-brand text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold shadow-sm hover:scale-[1.02] active:scale-95 transition-all">
                    Lanjut <ChevronRight size={14} />
                  </button>
                ) : (
                  <button onClick={handleSubmit} disabled={isSubmitting} className="flex items-center gap-1 px-5 sm:px-6 py-2 sm:py-2.5 bg-emerald-500 text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-black shadow-sm hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-70 disabled:hover:scale-100">
                    {isSubmitting ? "Menyimpan..." : "Simpan Hutang"}
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PAY DEBT MODAL */}
      <AnimatePresence>
        {payModalDebt && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setPayModalDebt(null)} />
            
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-xs sm:max-w-md md:max-w-lg bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
              
              <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 md:py-5 border-b border-card-border bg-body/30 shrink-0">
                <div>
                  <h3 className="text-base sm:text-xl font-black text-text-main tracking-tight">{payModalDebt.monthly > 0 ? "Bayar Cicilan" : "Bayar Hutang"}</h3>
                  <p className="text-[10px] sm:text-xs text-text-muted">{payModalDebt.name}</p>
                </div>
                <button onClick={() => setPayModalDebt(null)} className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-card-border/50 flex items-center justify-center text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors">
                  <X size={16} />
                </button>
              </div>

              <div className="p-3.5 sm:p-6 md:p-7 overflow-y-auto flex-1">
                {payError && (
                  <div className="mb-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold">
                    {payError}
                  </div>
                )}
                <div className="space-y-3 sm:space-y-4">
                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Nominal Bayar</label>
                    <div className="relative">
                      <span className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted font-bold text-xs sm:text-sm">Rp</span>
                      <input
                        type="number"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-3 text-text-main font-bold focus:border-brand focus:ring-1 focus:ring-brand transition-all outline-none text-xs sm:text-sm"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sumber Dana (Dompet)</label>
                    <select
                      value={payWalletId}
                      onChange={(e) => setPayWalletId(e.target.value)}
                      className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 text-text-main font-bold focus:border-brand focus:ring-1 focus:ring-brand transition-all outline-none appearance-none text-xs sm:text-sm"
                    >
                      <option value="">Bayar Manual (Tanpa Potong Saldo)</option>
                      {wallets.map(w => (
                        <option key={w.id} value={w.id}>{w.name} ({formatRp(w.balance)})</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="px-4 py-2.5 sm:px-6 sm:py-4 border-t border-card-border bg-body/30 flex justify-end shrink-0">
                <button onClick={handlePaySubmit} disabled={isPaying || !payAmount} className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-5 sm:px-6 py-2 sm:py-2.5 bg-emerald-500 text-white rounded-xl sm:rounded-2xl font-black shadow-md active:scale-95 transition-all disabled:opacity-70 text-xs sm:text-sm">
                  {isPaying ? "Memproses..." : "Konfirmasi Pembayaran"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Debts;
