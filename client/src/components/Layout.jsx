import React, { useState } from "react";
import Sidebar from "./Sidebar";
import TransactionModal from "./TransactionModal";
import ChatbotWidget from "./ChatbotWidget";
import {
  Plus,
  Download,
  Settings,
  LayoutDashboard,
  ReceiptText,
  Briefcase,
  HandCoins,
  PieChart,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";

const MOBILE_TABS = [
  { icon: LayoutDashboard, label: "Ringkas", path: "/" },
  { icon: ReceiptText, label: "Transaksi", path: "/transactions" },
  { icon: Briefcase, label: "Aset", path: "/assets" },
  { icon: HandCoins, label: "Hutang", path: "/debts" },
  { icon: PieChart, label: "Laporan", path: "/reports" },
];

const Layout = ({ children }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [transactionToEdit, setTransactionToEdit] = useState(null);
  const location = useLocation();

  React.useEffect(() => {
    const handleEditEvent = (e) => {
      setTransactionToEdit(e.detail);
      setIsModalOpen(true);
    };
    document.addEventListener("edit-transaction", handleEditEvent);
    return () =>
      document.removeEventListener("edit-transaction", handleEditEvent);
  }, []);

  const todayFormatted = new Date().toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  let title = "Halo, Idrus!";
  let subtitle = "Ringkasan kondisi keuangan Anda bulan ini";

  if (location.pathname === "/transactions") {
    title = "Transaksi";
    subtitle = "Kelola semua riwayat keuangan";
  } else if (location.pathname === "/assets") {
    title = "Aset Tracker";
    subtitle = "Pantau portofolio & kekayaan bersih";
  } else if (location.pathname === "/debts") {
    title = "Hutang & Kewajiban";
    subtitle = "Kelola cicilan, pinjaman, dan tagihan";
  } else if (location.pathname === "/reports") {
    title = "Laporan Keuangan";
    subtitle = "Analisis keuangan lengkap dalam satu halaman";
  } else if (location.pathname === "/settings") {
    title = "Pengaturan";
    subtitle = "Kelola dompet, data, dan akun Anda";
  }

  const handlePrimaryAction = () => {
    if (location.pathname === "/assets") {
      document.dispatchEvent(new CustomEvent("open-asset-modal"));
    } else if (location.pathname === "/debts") {
      document.dispatchEvent(new CustomEvent("open-debt-modal"));
    } else {
      setIsModalOpen(true);
    }
  };

  const showPrimaryAction =
    location.pathname === "/" ||
    location.pathname === "/assets" ||
    location.pathname === "/transactions" ||
    location.pathname === "/debts";

  return (
    <div className="flex min-h-screen bg-bg-main text-text-main font-sans selection:bg-brand/20 w-full max-w-full overflow-x-hidden">
      {/* Desktop Sidebar only — mobile uses the bottom navigation bar */}
      <Sidebar />

      <main className="flex-1 lg:ml-60 w-full max-w-full min-w-0 px-3.5 pt-4 pb-28 sm:px-6 sm:pt-6 md:p-7 md:pb-28 lg:p-9 lg:pb-12 transition-all overflow-x-hidden">
        <div className="mx-auto w-full max-w-[1440px] min-w-0">
          {/* Header — Native Mobile Greeting + Desktop Header */}
          <header className="flex justify-between items-center mb-4 sm:mb-6 md:mb-7 gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile golden AF mark (no duplicate hamburger/sidebar) */}
              <Link
                to="/"
                aria-label="Beranda AIFinance"
                className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full brand-gradient text-text-main font-black text-[12px] tracking-[-0.06em] shadow-[var(--shadow-brand)] shrink-0"
              >
                AF
              </Link>

              <div className="min-w-0">
                <p className="lg:hidden text-[11px] font-semibold text-text-muted leading-none mb-1 capitalize truncate">
                  {todayFormatted}
                </p>
                <div className="flex items-center gap-3">
                  <h1 className="text-[1.2rem] sm:text-2xl xl:text-[1.75rem] font-extrabold text-text-main tracking-tight leading-none truncate">
                    {title}
                  </h1>
                  <span className="hidden lg:inline-flex items-center px-3 py-1 rounded-full bg-card border border-card-border text-[11px] font-semibold text-text-muted capitalize">
                    {todayFormatted}
                  </span>
                </div>
                <p className="hidden lg:block text-sm text-text-muted font-medium mt-1.5 truncate">
                  {subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {location.pathname === "/transactions" && (
                <button
                  onClick={() =>
                    document.dispatchEvent(new CustomEvent("export-csv"))
                  }
                  className="flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:px-4 bg-card border border-card-border rounded-full text-xs md:text-sm font-bold text-text-main hover:border-brand/40 transition-all shadow-xs shrink-0"
                  aria-label="Export CSV"
                >
                  <Download size={15} className="text-brand" />
                  <span className="hidden sm:inline">Export CSV</span>
                </button>
              )}

              {showPrimaryAction && (
                <button
                  onClick={handlePrimaryAction}
                  aria-label="Tambah data"
                  className="bg-gradient-to-r from-[#F59E0B] to-[#EA580C] hover:brightness-105 sm:bg-none sm:bg-[#3B6EC2] sm:hover:bg-[#325FA9] text-white w-10 h-10 sm:w-auto sm:px-5 rounded-full text-xs md:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-all shadow-[0_6px_18px_rgba(234,88,12,0.35)] sm:shadow-sm active:scale-95 shrink-0 cursor-pointer"
                >
                  <Plus size={18} className="sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">
                    {location.pathname === "/assets"
                      ? "Tambah Aset"
                      : location.pathname === "/debts"
                        ? "Tambah Hutang"
                        : "Catat Transaksi"}
                  </span>
                </button>
              )}

              {/* Mobile Settings quick button (since sidebar is desktop-only) */}
              <Link
                to="/settings"
                aria-label="Pengaturan"
                className={`lg:hidden w-10 h-10 flex items-center justify-center rounded-full border transition-all shadow-xs shrink-0 ${
                  location.pathname === "/settings"
                    ? "bg-[#D96B27] border-[#D96B27] text-white"
                    : "bg-card border-card-border text-text-soft hover:text-brand"
                }`}
              >
                <Settings size={17} />
              </Link>
            </div>
          </header>

          {children}
        </div>
      </main>

      {/* Mobile Floating Bottom Navigation Bar (matching Reference 2 mobile app bar) */}
      <nav
        aria-label="Navigasi mobile"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 rounded-3xl bg-card/95 backdrop-blur-xl border border-card-border shadow-[0_10px_30px_rgba(28,25,23,0.12)] px-2 py-1.5 grid grid-cols-5 gap-1"
      >
        {MOBILE_TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all ${
                isActive
                  ? "bg-gradient-to-b from-[#FDECE1] to-[#FBD5BD] text-[#B8470B] shadow-xs"
                  : "text-text-muted hover:text-text-main"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    isActive ? "bg-[#D96B27] text-white" : ""
                  }`}
                >
                  <tab.icon size={15} />
                </span>
                <span className="text-[10px] font-bold leading-none truncate">
                  {tab.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setTransactionToEdit(null);
        }}
        onFinish={() => {
          document.dispatchEvent(new CustomEvent("portfolio-changed"));
        }}
        transactionToEdit={transactionToEdit}
      />

      {/* Chatbot UI Widget */}
      <ChatbotWidget />
    </div>
  );
};

export default Layout;
