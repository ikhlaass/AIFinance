import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Wallet,
  Upload,
  Download,
  User,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertTriangle,
  X,
  Zap,
  Database,
  Building2,
  Smartphone,
  Banknote,
  Target,
  PiggyBank,
  Sparkles,
  FileSpreadsheet,
  Server,
} from "lucide-react";
import AIAssignmentPanel from "../components/AIAssignmentPanel";
import {
  DEFAULT_NATIVE_API_URL,
  getApiBaseUrl,
  isNativeApp,
  setApiBaseUrl,
} from "../lib/apiConfig";
import { formatRp as toRp, formatCompactRp } from "../lib/format";

const WALLET_QUICK_PRESETS = ["BCA", "Mandiri", "BRI", "GoPay", "OVO", "DANA", "Tunai"];

const WALLET_CARD_STYLES = [
  {
    circle: "bg-gradient-to-br from-[#60A5FA] to-[#2563EB] text-white",
    pill: "bg-[#3B82F6]/12 text-[#1D4ED8]",
    wash: "hover:border-[#3B82F6]/45",
  },
  {
    circle: "bg-gradient-to-br from-[#4ADE80] to-[#16A34A] text-white",
    pill: "bg-[#22C55E]/12 text-[#15803D]",
    wash: "hover:border-[#22C55E]/45",
  },
  {
    circle: "bg-gradient-to-br from-[#FDBA74] to-[#EA580C] text-white",
    pill: "bg-[#F58220]/12 text-[#C25313]",
    wash: "hover:border-[#F58220]/45",
  },
  {
    circle: "bg-gradient-to-br from-[#F472B6] to-[#DB2777] text-white",
    pill: "bg-[#EC4899]/12 text-[#BE185D]",
    wash: "hover:border-[#EC4899]/45",
  },
  {
    circle: "bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-white",
    pill: "bg-[#0EA5E9]/12 text-[#0369A1]",
    wash: "hover:border-[#0EA5E9]/45",
  },
];

const STEP_BADGE_TONES = [
  "bg-[#3B6EC2] text-white",
  "bg-[#F58220] text-white",
  "bg-[#22C55E] text-white",
  "bg-[#EC4899] text-white",
];

const getWalletVisual = (name) => {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("cash") || lower.includes("tunai") || lower.includes("dompet")) {
    return { Icon: Banknote, kind: "Tunai" };
  }
  if (
    lower.includes("gopay") ||
    lower.includes("ovo") ||
    lower.includes("dana") ||
    lower.includes("shopeepay") ||
    lower.includes("linkaja")
  ) {
    return { Icon: Smartphone, kind: "E-Wallet" };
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
    return { Icon: Building2, kind: "Rekening Bank" };
  }
  return { Icon: Wallet, kind: "Dompet" };
};

const TABS = [
  { id: "wallet", label: "Dompet", shortLabel: "Dompet", icon: Wallet },
  { id: "import", label: "Import Data", shortLabel: "Data", icon: Database },
  { id: "ai-assign", label: "AI Assignment", shortLabel: "AI Atur", icon: Zap },
  { id: "account", label: "Akun & Target", shortLabel: "Akun", icon: User },
];

const Settings = () => {
  const [activeTab, setActiveTab] = useState("wallet");
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState("ok");

  const [overview, setOverview] = useState({
    user: { name: "", email: "" },
    preferences: { monthlyBudget: 0, annualTarget: 0, language: "id" },
  });

  const [wallets, setWallets] = useState([]);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [newWalletName, setNewWalletName] = useState("");
  const [newWalletBalance, setNewWalletBalance] = useState("0");

  const [profileName, setProfileName] = useState("");
  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState("");
  const [annualTargetInput, setAnnualTargetInput] = useState("");
  const [serverUrlInput, setServerUrlInput] = useState(() => getApiBaseUrl());

  const saveServerUrl = async (e) => {
    e.preventDefault();
    try {
      setIsBusy(true);
      const saved = setApiBaseUrl(serverUrlInput);
      setServerUrlInput(saved);
      await fetchWallets();
      showNotice(
        saved
          ? `Terhubung ke server ${saved}`
          : "Mode proxy lokal laptop aktif",
      );
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      showNotice(err.message || "Gagal terhubung ke server", "error");
    } finally {
      setIsBusy(false);
    }
  };

  const showNotice = useCallback((text, tone = "ok") => {
    setNotice(text);
    setNoticeTone(tone);
    window.setTimeout(() => setNotice(""), 3200);
  }, []);

  const fetchOverview = useCallback(async () => {
    const res = await fetch("/api/settings/overview");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal memuat pengaturan");
    setOverview({
      user: data.user || { name: "", email: "" },
      preferences: {
        monthlyBudget: Number(data.preferences?.monthlyBudget || 0),
        annualTarget: Number(data.preferences?.annualTarget || 0),
        language: data.preferences?.language || "id",
      },
    });
    setProfileName(data.user?.name || "");
    setMonthlyBudgetInput(
      data.preferences?.monthlyBudget ? String(Math.round(data.preferences.monthlyBudget)) : "",
    );
    setAnnualTargetInput(
      data.preferences?.annualTarget ? String(Math.round(data.preferences.annualTarget)) : "",
    );
  }, []);

  const fetchWallets = useCallback(async () => {
    const res = await fetch("/api/wallets");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal memuat dompet");
    setWallets(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        setIsBusy(true);
        await Promise.all([fetchOverview(), fetchWallets()]);
      } catch (err) {
        showNotice(err.message, "error");
      } finally {
        setIsBusy(false);
      }
    };
    bootstrap();
  }, [fetchOverview, fetchWallets, showNotice]);

  const saveProfile = async (e) => {
    e?.preventDefault();
    try {
      setIsBusy(true);
      const res = await fetch("/api/settings/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan profil");
      showNotice("Profil akun tersimpan");
      await fetchOverview();
      document.dispatchEvent(new CustomEvent("profile-updated"));
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setIsBusy(false);
    }
  };

  const saveFinancialTargets = async (e) => {
    e.preventDefault();
    try {
      setIsBusy(true);
      const monthlyBudget = Math.max(0, Number(monthlyBudgetInput || 0));
      const annualTarget = Math.max(0, Number(annualTargetInput || 0));

      const [budgetRes, targetRes] = await Promise.all([
        fetch("/api/settings/budget", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ monthlyBudget }),
        }),
        fetch("/api/settings/target", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ annualTarget }),
        }),
      ]);

      const budgetData = await budgetRes.json();
      const targetData = await targetRes.json();
      if (!budgetRes.ok) throw new Error(budgetData.error || "Gagal menyimpan budget");
      if (!targetRes.ok) throw new Error(targetData.error || "Gagal menyimpan target");

      showNotice("Budget & target investasi tersimpan");
      await fetchOverview();
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setIsBusy(false);
    }
  };

  const addWallet = async () => {
    try {
      setIsBusy(true);
      const res = await fetch("/api/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newWalletName.trim(),
          balance: Number(newWalletBalance || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menambah dompet");
      setNewWalletName("");
      setNewWalletBalance("0");
      showNotice("Dompet baru ditambahkan");
      await fetchWallets();
      setIsWalletModalOpen(false);
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setIsBusy(false);
    }
  };

  const deleteWallet = async (walletId) => {
    try {
      setIsBusy(true);
      const res = await fetch(`/api/wallets/${walletId}/delete`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus dompet");
      showNotice("Dompet dihapus");
      await fetchWallets();
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setIsBusy(false);
    }
  };

  const downloadTemplate = () => {
    const csv =
      "tanggal,tipe,kategori,jumlah,deskripsi,dompet,catatan\n2026-12-22,expense,Makanan,50000,Makan siang,BCA,";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-import-transaksi.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      setIsBusy(true);
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        showNotice("File CSV kosong atau tidak memiliki baris data", "error");
        return;
      }

      const rows = [];
      for (let i = 1; i < lines.length; i += 1) {
        const cols = lines[i].split(",").map((c) => c.replace(/^"|"$/g, "").trim());
        if (cols.length < 4) continue;
        const [date, type, category, amountRaw, description = "", walletName = ""] = cols;
        const amount = Number(String(amountRaw).replace(/[^0-9.-]/g, ""));
        if (!Number.isFinite(amount) || amount <= 0) continue;
        rows.push({
          date,
          type: type.toLowerCase() === "income" ? "income" : "expense",
          category: category || "Lainnya",
          amount,
          description,
          walletName,
        });
      }

      if (rows.length === 0) {
        showNotice("Tidak ada baris valid yang bisa diimpor", "error");
        return;
      }

      const res = await fetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengimpor CSV");

      showNotice(
        `Berhasil mengimpor ${data.importedCount} transaksi (${data.skippedCount} dilewati)`,
      );
      await fetchWallets();
      document.dispatchEvent(new CustomEvent("portfolio-changed"));
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setIsBusy(false);
    }
  };

  const walletStats = useMemo(() => {
    const totalBalance = wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
    const positiveTotal = wallets.reduce(
      (sum, w) => sum + Math.max(0, Number(w.balance || 0)),
      0,
    );
    const topWallet =
      wallets.length > 0
        ? wallets.reduce((best, cur) =>
            Number(cur.balance || 0) > Number(best.balance || 0) ? cur : best,
          )
        : null;
    const avgBalance = wallets.length > 0 ? totalBalance / wallets.length : 0;
    return { totalBalance, positiveTotal, topWallet, avgBalance };
  }, [wallets]);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 sm:space-y-5 pb-28 animate-in fade-in duration-500 min-w-0 overflow-x-hidden">
      {/* Row 1: Butter-Yellow Profile & Cash Hero + Segmented Navigation Card */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 items-stretch min-w-0">
        <article className="bento-hero-card relative overflow-hidden rounded-[1.45rem] p-5 sm:p-7 flex flex-col justify-between min-w-0">
          <div className="pointer-events-none absolute -top-8 -right-6 w-36 h-36 rounded-full bg-white/45 blur-xl" />
          <div className="pointer-events-none absolute -bottom-10 left-8 w-28 h-28 rounded-full bg-[#FFFBEB]/65 blur-lg" />

          <div className="relative z-10 min-w-0">
            <div className="flex items-start justify-between gap-3 min-w-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#1C1917] text-[#FDF8E1] flex items-center justify-center text-lg sm:text-xl font-black shrink-0 shadow-xs">
                  {(overview.user.name || "U").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] bento-hero-muted truncate">
                    Pengaturan & Dompet
                  </p>
                  <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight truncate">
                    {overview.user.name || "User"}
                  </h2>
                  <p className="text-xs font-medium bento-hero-muted truncate">
                    {overview.user.email || "Akun Utama"}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center rounded-full bg-[#22C55E] text-white px-2.5 py-0.5 text-[10px] font-bold shrink-0">
                {wallets.length} Dompet
              </span>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] bento-hero-muted">
                Total Saldo Likuid
              </p>
              <p className="mt-0.5 text-2xl sm:text-4xl font-extrabold tracking-tight tabular-nums whitespace-nowrap truncate">
                {toRp(walletStats.totalBalance)}
              </p>
            </div>

            <div className="mt-4 h-px w-full bento-hero-divider" />
            <div className="mt-3.5 grid grid-cols-2 gap-3 min-w-0">
              <div className="bento-hero-pill rounded-2xl px-3.5 py-2.5 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider bento-hero-muted truncate">
                  Budget Bulanan
                </p>
                <p
                  className="mt-0.5 text-sm sm:text-base font-extrabold tabular-nums whitespace-nowrap truncate"
                  title={toRp(overview.preferences.monthlyBudget)}
                >
                  {overview.preferences.monthlyBudget > 0
                    ? formatCompactRp(overview.preferences.monthlyBudget)
                    : "Belum diatur"}
                </p>
              </div>
              <div className="bento-hero-pill rounded-2xl px-3.5 py-2.5 text-right min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider bento-hero-muted truncate">
                  Target Investasi / Thn
                </p>
                <p
                  className="mt-0.5 text-sm sm:text-base font-extrabold tabular-nums whitespace-nowrap truncate"
                  title={toRp(overview.preferences.annualTarget)}
                >
                  {overview.preferences.annualTarget > 0
                    ? formatCompactRp(overview.preferences.annualTarget)
                    : "Belum diatur"}
                </p>
              </div>
            </div>
          </div>
        </article>

        {/* Right Bento Card: Tab Switcher & Quick Contextual Action */}
        <article className="surface-card-lg p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-text-main uppercase tracking-wider">
                  Panel Pengaturan
                </p>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Kelola dompet, impor CSV, AI, & target keuangan
                </p>
              </div>
              <span className="w-8 h-8 rounded-full bg-[#F58220]/15 text-[#D96B27] flex items-center justify-center shrink-0">
                <Sparkles size={15} />
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-card-alt border border-card-border">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl font-bold text-xs transition-all cursor-pointer min-w-0 ${
                      isActive
                        ? "bg-[#D96B27] text-white shadow-xs"
                        : "text-text-soft hover:text-text-main"
                    }`}
                  >
                    <Icon size={14} className="shrink-0" />
                    <span className="truncate hidden sm:inline">{tab.label}</span>
                    <span className="truncate sm:hidden">{tab.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-card-border">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                Dompet Saldo Terbesar
              </p>
              <p className="text-xs sm:text-sm font-extrabold text-text-main truncate">
                {walletStats.topWallet
                  ? `${walletStats.topWallet.name} (${formatCompactRp(walletStats.topWallet.balance)})`
                  : "Belum ada dompet"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab("wallet");
                setIsWalletModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#3B6EC2] hover:bg-[#325FA9] text-white text-xs sm:text-sm font-bold shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <Plus size={15} /> Tambah Dompet
            </button>
          </div>
        </article>
      </section>

      {notice && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2.5 shadow-xs ${
            noticeTone === "error"
              ? "border-[#EC4899]/35 bg-[#FDF2F8] text-[#BE185D]"
              : "border-[#34D399]/35 bg-[#F0FDF4] text-[#065F46]"
          }`}
        >
          {noticeTone === "error" ? (
            <AlertTriangle size={16} className="shrink-0" />
          ) : (
            <CheckCircle2 size={16} className="shrink-0" />
          )}
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: WALLET */}
      {activeTab === "wallet" && (
        <section className="space-y-4 sm:space-y-5 min-w-0">
          {/* Colorful Bento KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 min-w-0">
            <article className="rounded-[1.35rem] border border-[#60A5FA]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F2F8FE] to-[#DCEBFF] p-3 sm:p-5 flex flex-col justify-between min-h-[104px] shadow-[var(--shadow-card)] min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A] truncate">
                  Saldo Positif
                </p>
                <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0">
                  <Wallet size={13} />
                </span>
              </div>
              <h3
                className="mt-2 text-sm sm:text-xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
                title={toRp(walletStats.positiveTotal)}
              >
                {formatCompactRp(walletStats.positiveTotal)}
              </h3>
              <span className="mt-1.5 inline-flex w-fit rounded-full bg-[#3B82F6]/15 text-[#1E3A8A] px-2 py-0.5 text-[10px] font-bold">
                Total Kas Aktif
              </span>
            </article>

            <article className="rounded-[1.35rem] border border-[#34D399]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F3FCF7] to-[#D1FAE5] p-3 sm:p-5 flex flex-col justify-between min-h-[104px] shadow-[var(--shadow-card)] min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#065F46] truncate">
                  Rata-rata Dompet
                </p>
                <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0">
                  <PiggyBank size={13} />
                </span>
              </div>
              <h3
                className="mt-2 text-sm sm:text-xl font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap truncate"
                title={toRp(walletStats.avgBalance)}
              >
                {formatCompactRp(walletStats.avgBalance)}
              </h3>
              <span className="mt-1.5 inline-flex w-fit rounded-full bg-[#22C55E]/15 text-[#065F46] px-2 py-0.5 text-[10px] font-bold">
                Per Akun
              </span>
            </article>

            <article className="rounded-[1.35rem] border border-[#FDBA74]/40 bg-gradient-to-b from-[#FAF9F6] via-[#FFF8F1] to-[#FFEDD5] p-3 sm:p-5 flex flex-col justify-between min-h-[104px] shadow-[var(--shadow-card)] min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#9A3412] truncate">
                  Dompet Utama
                </p>
                <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#F58220] text-white flex items-center justify-center shrink-0">
                  <Building2 size={13} />
                </span>
              </div>
              <h3 className="mt-2 text-sm sm:text-xl font-extrabold text-[#0F172A] truncate">
                {walletStats.topWallet ? walletStats.topWallet.name : "-"}
              </h3>
              <span className="mt-1.5 inline-flex w-fit rounded-full bg-[#F58220]/15 text-[#9A3412] px-2 py-0.5 text-[10px] font-bold truncate max-w-full">
                {walletStats.topWallet
                  ? formatCompactRp(walletStats.topWallet.balance)
                  : "Kosong"}
              </span>
            </article>
          </div>

          {/* Wallet Cards Grid */}
          <div className="surface-card-lg p-5 sm:p-6 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-4 min-w-0">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-text-main tracking-tight truncate">
                  Daftar Dompet & Rekening
                </h3>
                <p className="text-xs text-text-muted mt-0.5 truncate">
                  Kelola rekening bank, e-wallet, dan kas tunai Anda
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-card-alt border border-card-border hover:border-[#D96B27]/50 text-xs font-bold text-text-main transition-all cursor-pointer shrink-0"
              >
                <Plus size={14} className="text-[#D96B27]" /> Dompet Baru
              </button>
            </div>

            {wallets.length === 0 ? (
              <div className="py-10 text-center rounded-2xl border border-dashed border-card-border bg-card-alt/50">
                <p className="text-sm font-bold text-text-main">Belum ada dompet</p>
                <p className="text-xs text-text-muted mt-1">
                  Tambahkan rekening atau e-wallet pertama Anda.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 min-w-0">
                {wallets.map((wallet, index) => {
                  const style = WALLET_CARD_STYLES[index % WALLET_CARD_STYLES.length];
                  const { Icon, kind } = getWalletVisual(wallet.name);
                  const balanceNum = Number(wallet.balance || 0);
                  const sharePct =
                    walletStats.positiveTotal > 0 && balanceNum > 0
                      ? ((balanceNum / walletStats.positiveTotal) * 100).toFixed(0)
                      : "0";

                  return (
                    <article
                      key={wallet.id}
                      className={`group rounded-2xl border border-card-border bg-card-alt/70 p-4 flex flex-col justify-between gap-3 transition-all hover:bg-card hover:shadow-sm min-w-0 ${style.wash}`}
                    >
                      <div className="flex items-start justify-between gap-3 min-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-xs ${style.circle}`}
                          >
                            <Icon size={17} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-text-main truncate">
                              {wallet.name}
                            </p>
                            <p className="text-[11px] font-medium text-text-muted truncate">
                              {kind}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => deleteWallet(wallet.id)}
                          className="p-2 rounded-full text-text-muted hover:text-[#BE185D] hover:bg-[#EC4899]/12 transition-all disabled:opacity-50 shrink-0 cursor-pointer"
                          title="Hapus dompet"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-2 border-t border-card-border/70 min-w-0">
                        <p
                          className={`text-base sm:text-lg font-extrabold tracking-tight tabular-nums whitespace-nowrap truncate ${
                            balanceNum < 0 ? "text-[#D6455D]" : "text-text-main"
                          }`}
                        >
                          {toRp(balanceNum)}
                        </p>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${style.pill}`}
                        >
                          {sharePct}% kas
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: IMPORT DATA CSV */}
      {activeTab === "import" && (
        <section className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4 sm:gap-5 min-w-0">
          <article className="surface-card-lg p-5 sm:p-6 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-text-main tracking-tight">
                  Langkah Import Transaksi CSV
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Masukkan banyak transaksi sekaligus dan sinkronkan saldo dompet
                </p>
              </div>
              <span className="w-9 h-9 rounded-full bg-[#3B82F6]/15 text-[#2563EB] flex items-center justify-center shrink-0">
                <FileSpreadsheet size={17} />
              </span>
            </div>

            <ol className="space-y-3">
              {[
                {
                  title: "Unduh Template CSV",
                  desc: "Gunakan format kolom resmi: tanggal, tipe, kategori, jumlah, deskripsi, dompet.",
                },
                {
                  title: "Isi Data Transaksi",
                  desc: "Pastikan tipe bernilai income atau expense dengan nominal angka positif.",
                },
                {
                  title: "Unggah File CSV",
                  desc: "Sistem mencocokkan nama dompet secara otomatis atau memakai dompet utama.",
                },
                {
                  title: "Saldo & Laporan Terbarui",
                  desc: "Seluruh dashboard, transaksi, dan grafik laporan ikut diperbarui otomatis.",
                },
              ].map((step, idx) => (
                <li
                  key={step.title}
                  className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-card-alt/70 border border-card-border"
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${
                      STEP_BADGE_TONES[idx % STEP_BADGE_TONES.length]
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-main">{step.title}</p>
                    <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </article>

          <article className="rounded-[1.45rem] border border-[#60A5FA]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F2F8FE] to-[#E2EFFF] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[var(--shadow-card)] min-w-0">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3B82F6]/15 text-[#1E3A8A] text-[10px] font-extrabold uppercase tracking-wider">
                <Upload size={12} /> Batch Import
              </span>
              <h3 className="mt-3 text-lg sm:text-xl font-extrabold text-[#0F172A] tracking-tight">
                Siap Impor Riwayat Transaksi?
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[#334155] leading-relaxed">
                Cocok untuk memindahkan catatan mutasi bank, e-wallet, atau spreadsheet
                keuangan lama Anda ke AIFinance.
              </p>

              <div className="mt-4 rounded-2xl bg-white/75 border border-[#60A5FA]/25 p-3.5 text-xs text-[#334155]">
                <p className="font-bold text-[#0F172A] mb-1">Contoh Header CSV:</p>
                <code className="block text-[11px] break-all text-[#1E3A8A] font-semibold">
                  tanggal,tipe,kategori,jumlah,deskripsi,dompet,catatan
                </code>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={downloadTemplate}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-white border border-card-border text-text-main hover:border-[#3B6EC2]/50 font-bold text-xs sm:text-sm transition-all cursor-pointer active:scale-95"
              >
                <Download size={15} className="text-[#3B6EC2]" /> Template CSV
              </button>
              <label className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-[#3B6EC2] hover:bg-[#325FA9] text-white font-bold text-xs sm:text-sm cursor-pointer shadow-xs transition-all active:scale-95">
                <Upload size={15} /> Upload File CSV
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
              </label>
            </div>
          </article>
        </section>
      )}

      {/* TAB 3: AI ASSIGNMENT */}
      {activeTab === "ai-assign" && <AIAssignmentPanel />}

      {/* TAB 4: AKUN & TARGET KEUANGAN */}
      {activeTab === "account" && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 min-w-0">
          {/* Profile Form */}
          <form
            onSubmit={saveProfile}
            className="surface-card-lg p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-text-main tracking-tight">
                    Profil Pengguna
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Identitas ini tampil di beranda & laporan Anda
                  </p>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#F58220]/15 text-[#D96B27] flex items-center justify-center shrink-0">
                  <User size={17} />
                </span>
              </div>

              <div className="rounded-2xl bg-card-alt/70 border border-card-border p-4 space-y-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    className="w-full bg-card border border-card-border rounded-xl px-3.5 py-2.5 text-text-main placeholder:text-text-muted outline-none focus:border-[#D96B27] font-semibold transition-all text-sm"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                    Email Terdaftar
                  </label>
                  <p className="text-sm font-semibold text-text-soft px-3.5 py-2 rounded-xl bg-card/60 border border-card-border/60 truncate">
                    {overview.user.email || "-"}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#3B6EC2] hover:bg-[#325FA9] text-white font-bold transition-all text-sm shadow-xs disabled:opacity-60 cursor-pointer active:scale-95"
            >
              <Save size={15} /> Simpan Profil
            </button>
          </form>

          {/* Budget & Target Form */}
          <form
            onSubmit={saveFinancialTargets}
            className="rounded-[1.45rem] border border-[#34D399]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F3FCF7] to-[#E2FAEE] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[var(--shadow-card)] min-w-0"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A] tracking-tight">
                    Target & Budget Keuangan
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Batas pengeluaran bulanan & target investasi tahunan
                  </p>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0">
                  <Target size={17} />
                </span>
              </div>

              <div className="rounded-2xl bg-white/80 border border-[#34D399]/25 p-4 space-y-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#065F46] block mb-1.5">
                    Budget Pengeluaran Bulanan (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={monthlyBudgetInput}
                    onChange={(e) => setMonthlyBudgetInput(e.target.value)}
                    placeholder="Contoh: 12000000"
                    className="w-full bg-white border border-card-border rounded-xl px-3.5 py-2.5 text-[#0F172A] placeholder:text-text-muted outline-none focus:border-[#22C55E] font-bold tabular-nums transition-all text-sm"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#065F46] block mb-1.5">
                    Target Investasi Tahunan (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={annualTargetInput}
                    onChange={(e) => setAnnualTargetInput(e.target.value)}
                    placeholder="Contoh: 100000000"
                    className="w-full bg-white border border-card-border rounded-xl px-3.5 py-2.5 text-[#0F172A] placeholder:text-text-muted outline-none focus:border-[#22C55E] font-bold tabular-nums transition-all text-sm"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#229663] hover:bg-[#1B7D52] text-white font-bold transition-all text-sm shadow-xs disabled:opacity-60 cursor-pointer active:scale-95"
            >
              <Save size={15} /> Simpan Target Keuangan
            </button>
          </form>

          {/* Server / Cloud Sync Config (for Capacitor iOS & Android) */}
          <form
            onSubmit={saveServerUrl}
            className="lg:col-span-2 rounded-[1.45rem] border border-[#60A5FA]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F2F8FE] to-[#E2EFFF] p-5 sm:p-6 flex flex-col gap-4 shadow-[var(--shadow-card)] min-w-0"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A] tracking-tight">
                  Koneksi Server API (Mobile & Cloud)
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  {isNativeApp()
                    ? "Aplikasi native aktif — atur IP Wi-Fi laptop atau URL cloud HTTPS yang terhubung ke Supabase."
                    : "Kosongkan di laptop untuk memakai proxy lokal. Isi URL backend cloud saat dipakai di HP."}
                </p>
              </div>
              <span className="w-9 h-9 rounded-full bg-[#3B6EC2] text-white flex items-center justify-center shrink-0">
                <Server size={17} />
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={serverUrlInput}
                onChange={(e) => setServerUrlInput(e.target.value)}
                placeholder={DEFAULT_NATIVE_API_URL}
                className="flex-1 bg-white border border-card-border rounded-xl px-3.5 py-2.5 text-[#0F172A] placeholder:text-text-muted outline-none focus:border-[#3B6EC2] font-semibold text-sm"
              />
              <button
                type="button"
                onClick={() => setServerUrlInput(DEFAULT_NATIVE_API_URL)}
                className="px-4 py-2.5 rounded-full bg-white border border-[#60A5FA]/40 text-[#1E3A8A] text-xs font-bold hover:bg-[#EFF6FF] cursor-pointer shrink-0"
              >
                LAN Mac
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#3B6EC2] hover:bg-[#325FA9] text-white text-xs sm:text-sm font-bold shadow-xs disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Save size={14} /> Simpan & Tes
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ADD WALLET MODAL */}
      {isWalletModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setIsWalletModalOpen(false)}
          />
          <div className="relative w-full max-w-xs sm:max-w-md md:max-w-lg bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 md:p-7 animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col overflow-y-auto">
            <div className="flex justify-between items-start mb-4 shrink-0">
              <div>
                <h2 className="text-base sm:text-xl font-extrabold text-text-main">
                  Tambah Dompet Baru
                </h2>
                <p className="text-[11px] text-text-muted font-semibold mt-0.5">
                  Buat akun bank, e-wallet, atau kas tunai
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsWalletModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full bg-card-alt text-text-muted hover:text-[#BE185D] hover:bg-[#EC4899]/10 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addWallet();
              }}
              className="space-y-4"
            >
              <div>
                <label className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-text-muted block mb-1.5">
                  Nama Bank / E-Wallet
                </label>
                <input
                  type="text"
                  placeholder="Contoh: BCA, OVO, DANA, SeaBank"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  required
                  className="w-full bg-card-alt border border-card-border rounded-2xl px-4 py-2.5 sm:py-3 text-text-main placeholder:text-text-muted outline-none focus:border-[#D96B27] font-semibold transition-all text-xs sm:text-sm"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {WALLET_QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNewWalletName(preset)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                        newWalletName === preset
                          ? "bg-[#D96B27] text-white border-[#D96B27]"
                          : "bg-card-alt text-text-soft border-card-border hover:border-[#D96B27]/40"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-text-muted block mb-1.5">
                  Saldo Awal (Rp)
                </label>
                <input
                  type="number"
                  placeholder="0"
                  value={newWalletBalance}
                  onChange={(e) => setNewWalletBalance(e.target.value)}
                  className="w-full bg-card-alt border border-card-border rounded-2xl px-4 py-2.5 sm:py-3 text-text-main outline-none focus:border-[#D96B27] font-bold tabular-nums transition-all text-xs sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-3 bg-[#3B6EC2] hover:bg-[#325FA9] text-white rounded-full font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-60 active:scale-95 text-xs sm:text-sm uppercase tracking-wider shadow-xs cursor-pointer"
              >
                <Plus size={16} /> {isBusy ? "Menyimpan..." : "Tambah Dompet"}
              </button>
            </form>
          </div>
        </div>
      )}

      {isBusy && (
        <div className="fixed bottom-24 md:bottom-6 right-4 sm:right-6 z-40 px-4 py-2.5 rounded-full bg-card border border-card-border text-xs font-bold text-text-main shadow-md">
          Memproses...
        </div>
      )}
    </div>
  );
};

export default Settings;
