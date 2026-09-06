import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeDollarSign, CalendarDays, CirclePlus, CreditCard, Gauge,
  ArrowDownRight, Wallet, X, ChevronRight, ChevronLeft,
  Building2, Car, Home, Phone, ShoppingBag, User, Briefcase, HandCoins,
  ToggleLeft, ToggleRight
} from "lucide-react";
import { SkeletonRows } from "../components/Skeleton";
import { motion, AnimatePresence } from "framer-motion";

const formatRp = (num) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(Math.round(Number(num) || 0)).replace("IDR", "Rp");

const debtCategories = [
  { id: "mortgage", label: "KPR Rumah", icon: Home, color: "text-emerald-500", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
  { id: "vehicle", label: "Kredit Kendaraan", icon: Car, color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  { id: "credit-card", label: "Kartu Kredit", icon: CreditCard, color: "text-rose-500", bg: "bg-rose-500/10", border: "border-rose-500/20" },
  { id: "paylater", label: "PayLater", icon: ShoppingBag, color: "text-orange-500", bg: "bg-orange-500/10", border: "border-orange-500/20" },
  { id: "bank-loan", label: "Pinjaman Bank", icon: Building2, color: "text-indigo-500", bg: "bg-indigo-500/10", border: "border-indigo-500/20" },
  { id: "personal", label: "Pinjaman Teman", icon: User, color: "text-teal-500", bg: "bg-teal-500/10", border: "border-teal-500/20" },
  { id: "business", label: "Pinjaman Usaha", icon: Briefcase, color: "text-cyan-500", bg: "bg-cyan-500/10", border: "border-cyan-500/20" },
  { id: "other", label: "Lainnya", icon: HandCoins, color: "text-gray-500", bg: "bg-gray-500/10", border: "border-gray-500/20" },
];

const DebtStatCard = ({ label, value, icon: Icon, tone, subValue }) => (
  <div className="h-full surface-card px-4 py-4 md:px-6 md:py-6 border border-card-border hover:border-brand/30 transition-all">
    <div className="flex h-full flex-col gap-3 md:gap-4">
      <div className={`shrink-0 w-10 h-10 md:w-11 md:h-11 rounded-2xl flex items-center justify-center ${tone}`}>
        <Icon size={18} className="md:w-5 md:h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] md:text-[11px] uppercase tracking-[0.22em] text-text-muted font-black truncate">
          {label}
        </p>
        <h3 className="mt-1.5 md:mt-2 text-xl sm:text-2xl md:text-[1.8rem] font-black text-text-main tracking-tight leading-tight whitespace-nowrap truncate tabular-nums" title={value}>
          {value}
        </h3>
        {subValue && <p className="mt-1 text-xs text-text-muted font-medium truncate">{subValue}</p>}
      </div>
    </div>
  </div>
);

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

  const [incomeAverage] = useState(15000000); // Mock average income for DTI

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
      const [debtsRes, installmentsRes, walletsRes] = await Promise.all([
        fetch("/api/debts"),
        fetch(`/api/debts/installments?limit=10`),
        fetch("/api/wallets"),
      ]);
      const debtsData = debtsRes.ok ? await debtsRes.json() : [];
      const installmentsData = installmentsRes.ok ? await installmentsRes.json() : [];
      const walletsData = walletsRes.ok ? await walletsRes.json() : [];

      setDebts(Array.isArray(debtsData) ? debtsData : []);
      setInstallments(Array.isArray(installmentsData) ? installmentsData : []);
      setWallets(Array.isArray(walletsData) ? walletsData : []);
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
  
  // Debt to Income Ratio
  const dtiRatio = (totalMonthly / incomeAverage) * 100;
  const healthStatus = dtiRatio < 20 ? 'Excellent' : dtiRatio < 35 ? 'Good' : dtiRatio < 50 ? 'Warning' : 'Danger';
  const healthColor = dtiRatio < 35 ? 'text-emerald-500' : dtiRatio < 50 ? 'text-orange-500' : 'text-rose-500';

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
    } catch (err) {
      setPayError(err.message);
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      
      {/* AI Health Bar & Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-4 md:gap-5">
        {/* DTI Gauge Card */}
        <div className="relative overflow-hidden rounded-[1.75rem] bg-card border border-card-border p-7 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Gauge size={16} className={healthColor} />
              <p className="text-[11px] font-black uppercase tracking-[0.1em] text-text-muted">Debt-to-Income Ratio</p>
            </div>
            <div className="flex items-baseline gap-2">
              <h2 className={`text-4xl font-black tracking-tighter tabular-nums ${healthColor}`}>
                {dtiRatio.toFixed(1)}%
              </h2>
              <span className={`text-sm font-bold px-2 py-1 rounded-md ${healthColor} bg-current/10`}>
                {healthStatus}
              </span>
            </div>
            <p className="mt-3 text-xs font-medium text-text-muted leading-relaxed">
              Kamu menghabiskan <strong>{formatRp(totalMonthly)}</strong> setiap bulan untuk membayar cicilan dari estimasi pendapatan bulananmu.
              {dtiRatio > 35 && " Pertimbangkan untuk tidak menambah hutang konsumtif baru."}
            </p>
          </div>
          
          <div className="mt-6 h-2 rounded-full bg-card-border overflow-hidden">
            <div className={`h-full rounded-full ${dtiRatio < 35 ? 'bg-emerald-500' : dtiRatio < 50 ? 'bg-orange-500' : 'bg-rose-500'}`} style={{ width: `${Math.min(100, dtiRatio)}%` }} />
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5">
          <DebtStatCard label="Total Sisa Hutang" value={formatRp(totalPrincipal)} icon={CreditCard} tone="text-rose-500 bg-rose-500/10" subValue={`${activeDebts.length} Hutang Aktif`} />
          <DebtStatCard label="Cicilan Bulanan" value={formatRp(totalMonthly)} icon={ArrowDownRight} tone="text-[#5B4CF7] bg-[#5B4CF7]/10" />
          <DebtStatCard label="Total Sudah Dibayar" value={formatRp(totalPaid)} icon={Wallet} tone="text-emerald-500 bg-emerald-500/10" />
        </div>
      </section>

      {/* Tabs */}
      <section className="flex flex-wrap gap-2 bg-card/70 border border-card-border rounded-2xl p-2 w-fit shadow-sm">
        {[{ key: "active", label: "Hutang Aktif" }, { key: "paid", label: "Lunas" }].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === tab.key ? "bg-body text-text-main shadow-sm" : "text-text-muted hover:text-text-main"}`}
          >
            {tab.label}
          </button>
        ))}
      </section>

      {/* Debt List */}
      <section className="surface-card-lg p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-black text-text-main tracking-tight">Daftar Hutang</h3>
        </div>

        {isLoading ? <SkeletonRows count={3} /> : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {debts.filter(d => d.status === activeTab).map(debt => {
              const cat = debtCategories.find(c => c.id === debt.type) || debtCategories[7];
              const Icon = cat.icon;
              const progress = debt.principal > 0 ? Math.min(100, (debt.paid / (debt.principal + (debt.paid > debt.principal ? debt.paid - debt.principal : 0))) * 100) : 0;
              
              return (
                <div key={debt.id} className="bg-body/50 border border-card-border rounded-[1.25rem] p-5 hover:border-brand/40 transition-colors group cursor-pointer relative overflow-hidden">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${cat.bg} ${cat.color} border ${cat.border}`}>
                        <Icon size={24} />
                      </div>
                      <div>
                        <h4 className="text-base font-black text-text-main leading-tight">{debt.name}</h4>
                        <p className="text-xs text-text-muted mt-1 font-semibold">{debt.lenderName || cat.label}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Sisa Pokok</p>
                      <p className="text-sm font-black text-text-main tabular-nums">{formatRp(debt.remaining)}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4 bg-card rounded-xl p-3 border border-card-border">
                    <div>
                      <p className="text-[10px] text-text-muted font-bold uppercase tracking-wide">Cicilan / Bulan</p>
                      <p className="text-sm font-black text-text-main tabular-nums mt-0.5">{formatRp(debt.monthly)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-muted font-bold uppercase tracking-wide">Jatuh Tempo</p>
                      <p className="text-sm font-black text-orange-500 mt-0.5">Tgl {debt.dueDateDay || '?'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 rounded-full bg-card-border overflow-hidden">
                      <div className="h-full rounded-full brand-gradient" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="text-xs font-bold text-text-muted tabular-nums w-12 text-right">{progress.toFixed(0)}%</span>
                  </div>

                  {debt.status !== 'paid' && (
                    <div className="mt-5 pt-4 border-t border-card-border flex justify-end items-center">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setPayAmount(debt.monthly > 0 ? debt.monthly : debt.remaining);
                          setPayWalletId(debt.walletId || "");
                          setPayModalDebt(debt);
                        }}
                        className="px-4 py-2 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-xl text-xs font-bold transition-colors"
                      >
                        {debt.monthly > 0 ? "Bayar Cicilan" : "Bayar Hutang"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            
            {debts.filter(d => d.status === activeTab).length === 0 && (
              <div className="col-span-full py-10 flex flex-col items-center text-center">
                <CreditCard size={48} className="text-text-muted/30 mb-4" />
                <p className="text-text-main font-bold">Tidak ada hutang aktif.</p>
                <p className="text-sm text-text-muted mt-1">Hutang yang ditambahkan akan muncul di sini.</p>
              </div>
            )}
          </div>
        )}
      </section>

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
              <div className="h-1 w-full bg-card-border shrink-0"><div className="h-full bg-[#5B4CF7] transition-all duration-300" style={{ width: `${(step/3)*100}%` }} /></div>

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
                              className={`flex flex-col items-center p-2 sm:p-3 rounded-xl sm:rounded-2xl border transition-all ${isActive ? 'bg-[#5B4CF7]/10 border-[#5B4CF7]' : 'bg-body/50 border-card-border hover:border-text-muted/30'}`}>
                              <Icon size={18} className={isActive ? 'text-[#5B4CF7]' : 'text-text-muted'} />
                              <span className={`text-[9px] sm:text-xs font-bold mt-1 text-center truncate w-full ${isActive ? 'text-[#5B4CF7]' : 'text-text-muted'}`}>{cat.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Nama Hutang *</label>
                      <input value={form.name} onChange={e => updateForm('name', e.target.value)} placeholder="Contoh: KPR Rumah, Kartu Kredit BCA"
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-[#5B4CF7] text-text-main font-semibold placeholder:text-text-muted/50 text-xs sm:text-sm" />
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Pemberi Pinjaman (Bank/Institusi)</label>
                      <input value={form.lenderName} onChange={e => updateForm('lenderName', e.target.value)} placeholder="Contoh: Bank Mandiri, Shopee, Budi"
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-[#5B4CF7] text-text-main font-semibold placeholder:text-text-muted/50 text-xs sm:text-sm" />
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
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none focus:border-[#5B4CF7] text-text-main font-black text-xs sm:text-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">DP / Uang Muka</label>
                      <div className="relative">
                        <span className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 font-bold text-text-muted text-xs sm:text-sm">Rp</span>
                        <input type="number" value={form.dpAmount} onChange={e => updateForm('dpAmount', e.target.value)} placeholder="0"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none focus:border-[#5B4CF7] text-text-main font-bold text-xs sm:text-sm" />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Bunga %/Th</label>
                        <input type="number" step="0.1" value={form.interestRate} onChange={e => updateForm('interestRate', e.target.value)} placeholder="0"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2 sm:px-3 py-2 sm:py-2.5 outline-none focus:border-[#5B4CF7] text-text-main font-bold text-xs sm:text-sm" />
                      </div>
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tipe Bunga</label>
                        <select value={form.interestType} onChange={e => updateForm('interestType', e.target.value)}
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2 sm:px-3 py-2 sm:py-2.5 outline-none focus:border-[#5B4CF7] text-text-main font-bold appearance-none text-xs sm:text-sm">
                          <option value="fixed">Fixed</option>
                          <option value="annuity">Anuitas</option>
                          <option value="effective">Efektif</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tenor (Bln)</label>
                        <input type="number" value={form.tenorMonths} onChange={e => updateForm('tenorMonths', e.target.value)} placeholder="12"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2 sm:px-3 py-2 sm:py-2.5 outline-none focus:border-[#5B4CF7] text-text-main font-bold text-xs sm:text-sm" />
                      </div>
                    </div>

                    {/* LIVE SMART CALCULATION */}
                    <div className="bg-[#5B4CF7]/5 border border-[#5B4CF7]/20 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Gauge size={14} className="text-[#5B4CF7]" />
                        <h4 className="text-[11px] sm:text-xs font-black text-[#5B4CF7] uppercase tracking-wider">Estimasi Cicilan</h4>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:gap-3">
                        <div>
                          <p className="text-[10px] sm:text-xs text-text-muted">Pokok Bersih</p>
                          <p className="text-xs sm:text-sm font-black text-text-main tabular-nums">{formatRp(liveCalc.loanAmount)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] sm:text-xs text-text-muted">Cicilan / Bln</p>
                          <p className="text-sm sm:text-base font-black text-[#5B4CF7] tabular-nums">{formatRp(liveCalc.monthly)}</p>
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
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 outline-none focus:border-[#5B4CF7] text-text-main font-semibold text-xs sm:text-sm" />
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tgl Jatuh Tempo</label>
                      <input type="number" min="1" max="31" value={form.dueDateDay} onChange={e => updateForm('dueDateDay', e.target.value)} placeholder="Tgl 1-31"
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 outline-none focus:border-[#5B4CF7] text-text-main font-semibold text-xs sm:text-sm" />
                    </div>

                    <div className="bg-body/50 border border-card-border rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-text-main">Hutang Sudah Berjalan?</p>
                        <p className="text-[9px] sm:text-xs text-text-muted">Aktifkan jika sudah dicicil sebelumnya</p>
                      </div>
                      <button type="button" onClick={() => updateForm('isExisting', !form.isExisting)}>
                        {form.isExisting ? <ToggleRight size={24} className="text-[#5B4CF7]" /> : <ToggleLeft size={24} className="text-text-muted" />}
                      </button>
                    </div>

                    {form.isExisting && (
                      <div>
                        <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sudah Dicicil Berapa Bulan?</label>
                        <input type="number" value={form.elapsedMonths} onChange={e => updateForm('elapsedMonths', e.target.value)} placeholder="0"
                          className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-[#5B4CF7] text-text-main font-semibold text-xs sm:text-sm" />
                      </div>
                    )}

                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Bayar Otomatis dari Dompet? (Opsional)</label>
                      <select value={form.walletId} onChange={e => updateForm('walletId', e.target.value)}
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-[#5B4CF7] text-text-main font-semibold appearance-none text-xs sm:text-sm">
                        <option value="">Jangan potong otomatis</option>
                        {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Catatan (Opsional)</label>
                      <textarea value={form.notes} onChange={e => updateForm('notes', e.target.value)} placeholder="Catatan pinjaman..." rows={2}
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 outline-none focus:border-[#5B4CF7] text-text-main font-medium resize-none text-xs sm:text-sm" />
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
                  <button onClick={handleNextStep} className="flex items-center gap-1 px-4 sm:px-5 py-2 sm:py-2.5 bg-[#5B4CF7] text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold shadow-sm hover:scale-[1.02] active:scale-95 transition-all">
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
                        className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-3 text-text-main font-bold focus:border-[#5B4CF7] focus:ring-1 focus:ring-[#5B4CF7] transition-all outline-none text-xs sm:text-sm"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Sumber Dana (Dompet)</label>
                    <select
                      value={payWalletId}
                      onChange={(e) => setPayWalletId(e.target.value)}
                      className="w-full bg-body border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 text-text-main font-bold focus:border-[#5B4CF7] focus:ring-1 focus:ring-[#5B4CF7] transition-all outline-none appearance-none text-xs sm:text-sm"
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
