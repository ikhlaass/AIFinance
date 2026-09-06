import React, { useEffect, useState } from "react";
import {
  Wallet,
  Upload,
  Send,
  User,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  X,
  Zap,
  Database,
} from "lucide-react";
import AIAssignmentPanel from "../components/AIAssignmentPanel";

const toRp = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(Number(value || 0))
    .replace("IDR", "Rp");

const Settings = () => {
  const [activeTab, setActiveTab] = useState("wallet");
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState("ok");

  const [overview, setOverview] = useState({
    user: { name: "", email: "" },
    telegram: {
      connected: false,
      chatIdMasked: "",
      botUsername: null,
      botLink: null,
    },
  });

  const [wallets, setWallets] = useState([]);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [newWalletName, setNewWalletName] = useState("");
  const [newWalletBalance, setNewWalletBalance] = useState("0");
  const [profileName, setProfileName] = useState("");

  const showNotice = (text, tone = "ok") => {
    setNotice(text);
    setNoticeTone(tone);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const fetchOverview = async () => {
    const res = await fetch("/api/settings/overview");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal memuat pengaturan");
    setOverview(data);
    setProfileName(data.user?.name || "");
  };

  const fetchWallets = async () => {
    const res = await fetch("/api/wallets");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal memuat dompet");
    setWallets(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    const bootstrap = async () => {
      try {
        setIsBusy(true);
        await fetchOverview();
        await fetchWallets();
      } catch (err) {
        showNotice(err.message, "error");
      } finally {
        setIsBusy(false);
      }
    };
    bootstrap();
  }, []);

  const saveProfile = async () => {
    try {
      setIsBusy(true);
      const res = await fetch("/api/settings/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan profil");
      showNotice("Profil tersimpan");
      await fetchOverview();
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
    } catch (err) {
      showNotice(err.message, "error");
    } finally {
      setIsBusy(false);
    }
  };


  const downloadTemplate = () => {
    const csv =
      "tanggal,tipe,kategori,jumlah,deskripsi,dompet,catatan\n2026-04-25,expense,Makanan,50000,Makan siang,BCA,";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-import-transaksi.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const TABS = [
    { id: "wallet", label: "Dompet", shortLabel: "Dompet", icon: Wallet },
    { id: "import", label: "Manajemen Data", shortLabel: "Data", icon: Database },
    { id: "ai-assign", label: "AI Assignment", shortLabel: "AI Atur", icon: Zap },
    { id: "account", label: "Akun", shortLabel: "Akun", icon: User },
  ];

  const totalBalance = wallets.reduce(
    (sum, w) => sum + Number(w.balance || 0),
    0,
  );

  return (
    <div className="max-w-[1600px] mx-auto space-y-6 sm:space-y-8 pb-32 animate-in fade-in duration-700 w-full max-w-full min-w-0 overflow-x-hidden">
      {/* Profile hero */}
      <section className="relative overflow-hidden rounded-3xl md:rounded-[1.75rem] brand-gradient p-5 sm:p-7 md:p-9 text-white shadow-[0_24px_60px_-20px_rgba(79,70,229,0.7)] min-w-0">
        <div className="absolute -top-16 -right-10 w-64 h-64 rounded-full bg-white/15 blur-3xl animate-float-slow" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-end justify-between gap-5 sm:gap-6 min-w-0">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center text-xl sm:text-2xl font-black shrink-0">
              {(overview.user.name || "U").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-white/70">
                Akun
              </p>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight truncate">
                {overview.user.name || "User"}
              </h2>
              <p className="text-xs font-medium text-white/70 mt-0.5 truncate">
                {overview.user.email || "-"}
              </p>
            </div>
          </div>
          <div className="text-left md:text-right min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60 truncate">
              Total Saldo • {wallets.length} Dompet
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-black tabular-nums whitespace-nowrap truncate">
              {toRp(totalBalance)}
            </p>
          </div>
        </div>
      </section>

      {notice && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-bold flex items-center gap-2 ${
            noticeTone === "error"
              ? "border-rose-500/40 bg-rose-500/10 text-rose-500"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
          }`}
        >
          {noticeTone === "error" ? (
            <AlertTriangle size={16} />
          ) : (
            <CheckCircle2 size={16} />
          )}
          {notice}
        </div>
      )}

      {/* Responsive Segmented Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-card/80 backdrop-blur-xl border border-card-border rounded-2xl shadow-sm min-w-0 w-full">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1 sm:px-4 rounded-xl font-bold text-xs sm:text-sm transition-all min-w-0 ${
                isActive
                  ? "brand-gradient text-white shadow-md shadow-brand/25"
                  : "text-text-muted hover:text-text-main hover:bg-body/40"
              }`}
            >
              <Icon size={16} className="shrink-0" />
              <span className="truncate hidden sm:inline">{tab.label}</span>
              <span className="truncate sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "wallet" && (
        <section className="space-y-6 min-w-0">
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-text-main uppercase tracking-widest truncate">
                Saldo Dompet
              </h2>
              <p className="text-xs text-text-muted mt-0.5 truncate">
                Kelola akun keuangan Anda
              </p>
            </div>
            <button
              onClick={() => setIsWalletModalOpen(true)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-brand text-white font-bold text-xs sm:text-sm hover:shadow-lg shadow-brand/30 transition-all active:scale-95 shrink-0"
            >
              <Plus size={16} /> Tambah
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 min-w-0">
            {wallets.map((wallet) => (
              <article
                key={wallet.id}
                className="surface-card px-4 sm:px-5 py-3.5 sm:py-4 hover:border-brand/40 flex items-start justify-between gap-3 rounded-2xl min-w-0"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-text-muted truncate">
                    {wallet.name}
                  </p>
                  <p
                    className={`mt-1.5 sm:mt-2 text-base sm:text-lg font-black leading-tight tracking-tight tabular-nums whitespace-nowrap truncate ${
                      Number(wallet.balance) < 0
                        ? "text-rose-500"
                        : "text-emerald-500"
                    }`}
                  >
                    {toRp(wallet.balance)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => deleteWallet(wallet.id)}
                  className="p-1.5 sm:p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-all disabled:opacity-50 shrink-0"
                  title="Hapus dompet"
                >
                  <Trash2 size={16} />
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === "import" && (
        <section className="space-y-6">
          <div>
            <h2 className="text-sm font-bold text-text-main uppercase tracking-widest">
              Import Transaksi
            </h2>
            <p className="text-xs text-text-muted mt-1">
              Impor data transaksi dari file CSV
            </p>
          </div>

          <div className="surface-card-lg p-6 md:p-8">
            <ol className="space-y-3 mb-6">
              {[
                "Download template CSV terlebih dahulu.",
                "Isi data transaksi sesuai format.",
                "Upload file CSV yang sudah diisi.",
                "Review data sebelum import permanen.",
              ].map((step, idx) => (
                <li key={idx} className="flex gap-4">
                  <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 text-primary font-bold flex items-center justify-center text-sm">
                    {idx + 1}
                  </span>
                  <span className="text-text-main font-medium pt-0.5">
                    {step}
                  </span>
                </li>
              ))}
            </ol>

            <div className="flex flex-row flex-nowrap gap-2 pt-4 border-t border-card-border overflow-x-auto pb-1">
              <button
                type="button"
                onClick={downloadTemplate}
                className="shrink-0 px-5 py-2.5 rounded-xl border border-card-border font-bold hover:bg-body/40 transition-all text-sm"
              >
                Download Template
              </button>
              <label className="shrink-0 px-5 py-2.5 rounded-xl bg-primary text-white font-bold cursor-pointer hover:shadow-lg shadow-primary/30 transition-all text-sm">
                Upload File CSV
                <input type="file" accept=".csv" className="hidden" />
              </label>
            </div>
          </div>
        </section>
      )}



      {activeTab === "account" && (
        <section className="space-y-6">
          <div>
            <h2 className="text-sm font-bold text-text-main uppercase tracking-widest">
              Pengaturan Akun
            </h2>
            <p className="text-xs text-text-muted mt-1">
              Kelola profil dan data akun Anda
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="surface-card p-6">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-text-muted mb-4">
                Informasi Akun
              </p>
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-bold text-text-muted mb-1">Nama</p>
                  <p className="font-bold text-lg text-text-main">
                    {overview.user.name || "User"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-text-muted mb-1">
                    Email
                  </p>
                  <p className="font-medium text-sm text-text-muted">
                    {overview.user.email || "-"}
                  </p>
                </div>
              </div>
            </div>

            <div className="surface-card p-6 flex flex-col justify-between">
              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.14em] text-text-muted block mb-3">
                  Ubah Nama Lengkap
                </label>
                <input
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Masukkan nama lengkap"
                  className="w-full bg-body/50 border border-card-border rounded-xl px-4 py-3 text-text-main placeholder:text-text-muted outline-none focus:border-primary transition-all text-sm mb-4"
                />
              </div>
              <button
                type="button"
                onClick={saveProfile}
                disabled={isBusy}
                className="w-full px-5 py-3 rounded-xl bg-primary hover:shadow-lg shadow-primary/30 text-white font-bold transition-all text-sm"
              >
                <Save size={16} className="inline mr-2" /> Simpan
              </button>
            </div>
          </div>
        </section>
      )}

      {activeTab === "ai-assign" && <AIAssignmentPanel />}

      {isWalletModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setIsWalletModalOpen(false)}
          />
          <div className="relative w-full max-w-xs sm:max-w-md md:max-w-lg bg-card border border-card-border rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 md:p-8 animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col overflow-y-auto">
            <div className="flex justify-between items-start mb-3 sm:mb-5 shrink-0">
              <div>
                <h2 className="text-base sm:text-xl font-black text-text-main">
                  Tambah Dompet
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted font-bold uppercase tracking-wider mt-0.5">
                  Buat akun keuangan baru
                </p>
              </div>
              <button
                onClick={() => setIsWalletModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addWallet();
              }}
              className="space-y-3 sm:space-y-4"
            >
              <div>
                <label className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-text-muted block mb-1 sm:mb-1.5">
                  Nama Bank / E-Wallet
                </label>
                <input
                  type="text"
                  placeholder="Contoh: BCA, OVO, Dana"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  required
                  className="w-full bg-body/50 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 text-text-main placeholder:text-text-muted outline-none focus:border-primary font-semibold transition-all text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-text-muted block mb-1 sm:mb-1.5">
                  Saldo Awal (Rp)
                </label>
                <input
                  type="number"
                  placeholder="0"
                  value={newWalletBalance}
                  onChange={(e) => setNewWalletBalance(e.target.value)}
                  className="w-full bg-body/50 border border-card-border rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-3 text-text-main outline-none focus:border-primary font-semibold transition-all text-xs sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-2.5 sm:py-3.5 bg-primary hover:shadow-lg shadow-primary/30 text-white rounded-xl sm:rounded-2xl font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-60 active:scale-95 mt-1 sm:mt-2 text-xs sm:text-sm uppercase tracking-wider"
              >
                <Plus size={16} /> {isBusy ? "Membuat..." : "Konfirmasi"}
              </button>
            </form>
          </div>
        </div>
      )}

      {isBusy && (
        <div className="fixed bottom-5 right-5 px-5 py-3 rounded-xl bg-card border border-card-border text-sm font-bold text-text-main shadow-lg animate-in slide-in-from-bottom">
          ⏳ Memproses...
        </div>
      )}
    </div>
  );
};

export default Settings;
