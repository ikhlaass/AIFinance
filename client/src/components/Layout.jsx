import React, { useState } from "react";
import Sidebar from "./Sidebar";
import TransactionModal from "./TransactionModal";
import ChatbotWidget from "./ChatbotWidget";
import { Plus, Download, Sun, Moon, Menu } from "lucide-react";
import { useLocation } from "react-router-dom";

const BrandMark = ({ compact = false }) => (
  <div
    className={
      compact
        ? "relative shrink-0 w-10 h-10 rounded-[0.95rem] brand-gradient p-[1.5px] shadow-[0_8px_22px_rgba(79,70,229,0.35)]"
        : "relative shrink-0 w-12 h-12 rounded-[1.1rem] brand-gradient p-[1.5px] shadow-[0_10px_30px_rgba(79,70,229,0.4)]"
    }
  >
    <div className="relative w-full h-full rounded-[inherit] brand-gradient flex items-center justify-center overflow-hidden">
      <div className="absolute -right-1 -top-1 w-5 h-5 rounded-full bg-white/25 blur-sm"></div>
      <span
        className={
          compact
            ? "relative text-white font-black text-[13px] tracking-[-0.08em] leading-none"
            : "relative text-white font-black text-[15px] tracking-[-0.08em] leading-none"
        }
      >
        AF
      </span>
    </div>
  </div>
);

const Layout = ({ children, theme, toggleTheme }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [transactionToEdit, setTransactionToEdit] = useState(null);
  const location = useLocation();
  const isDark = theme === "dark";

  React.useEffect(() => {
    const handleEditEvent = (e) => {
      setTransactionToEdit(e.detail);
      setIsModalOpen(true);
    };
    document.addEventListener("edit-transaction", handleEditEvent);
    return () =>
      document.removeEventListener("edit-transaction", handleEditEvent);
  }, []);

  // Menentukan Judul dan Subjudul Berdasarkan Halaman yang Aktif
  let title = "Dashboard";
  let subtitle = "Ringkasan keuangan Anda";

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
    subtitle = "Kelola preferensi aplikasi dan integrasi";
  }

  return (
    <div className="flex min-h-screen bg-bg-main text-text-main font-sans selection:bg-brand/25 transition-colors duration-300 w-full max-w-full overflow-x-hidden">
      <Sidebar
        theme={theme}
        toggleTheme={toggleTheme}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Mobile sidebar overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <main className="flex-1 lg:ml-64 w-full max-w-full min-w-0 p-4 pb-28 md:p-8 md:pb-12 lg:p-12 transition-all overflow-x-hidden">
        <div className="mx-auto w-full max-w-[1400px] min-w-0">
          {/* Header */}
          <header className="flex justify-between items-center mb-6 md:mb-12 gap-2 sm:gap-4 md:gap-10 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
              {/* Mobile: hamburger + brand */}
              <button
                onClick={() => setIsSidebarOpen(true)}
                aria-label="Buka menu"
                className="lg:hidden w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-2xl bg-card border border-card-border text-text-soft hover:text-brand transition-all shadow-sm shrink-0"
              >
                <Menu size={18} />
              </button>
              <div className="lg:hidden shrink-0">
                <BrandMark compact />
              </div>

              <div className="hidden lg:block min-w-0">
                <h1 className="text-2xl xl:text-3xl font-black text-text-main tracking-tight leading-none truncate">
                  {title}
                </h1>
                <p className="text-sm text-text-muted font-medium tracking-wide mt-1 truncate">
                  {subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 md:gap-3 shrink-0">
              {/* Theme toggle — mobile only (desktop uses the sidebar toggle) */}
              <button
                onClick={toggleTheme}
                aria-label="Ganti tema"
                className="lg:hidden w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-2xl bg-card border border-card-border text-text-soft hover:text-brand hover:border-brand/40 transition-all shadow-sm shrink-0"
              >
                {isDark ? <Sun size={17} /> : <Moon size={17} />}
              </button>

              {location.pathname === "/transactions" && (
                <button
                  onClick={() =>
                    document.dispatchEvent(new CustomEvent("export-csv"))
                  }
                  className="flex items-center justify-center gap-1.5 px-2.5 sm:px-4 h-10 sm:h-11 bg-card border border-card-border rounded-2xl text-xs md:text-sm font-bold text-text-main hover:border-brand/40 transition-all shadow-sm shrink-0"
                >
                  <Download size={16} className="text-brand" />
                  <span className="hidden sm:inline">Export CSV</span>
                </button>
              )}

              {(location.pathname === "/assets" ||
                location.pathname === "/transactions" ||
                location.pathname === "/debts") && (
                <button
                  onClick={() => {
                    if (location.pathname === "/assets") {
                      document.dispatchEvent(
                        new CustomEvent("open-asset-modal"),
                      );
                    } else if (location.pathname === "/debts") {
                      document.dispatchEvent(
                        new CustomEvent("open-debt-modal"),
                      );
                    } else {
                      setIsModalOpen(true);
                    }
                  }}
                  className="brand-gradient text-white px-3 sm:px-6 h-10 sm:h-11 rounded-2xl text-xs md:text-sm font-black flex items-center gap-1.5 sm:gap-2 transition-all shadow-[0_10px_28px_-8px_rgba(79,70,229,0.65)] hover:brightness-110 active:scale-95 shrink-0"
                >
                  <Plus size={16} />
                  <span className="hidden sm:inline">
                    {location.pathname === "/assets"
                      ? "Tambah Aset"
                      : location.pathname === "/debts"
                        ? "Tambah Hutang"
                        : "Tambah Transaksi"}
                  </span>
                  <span className="sm:hidden">Tambah</span>
                </button>
              )}
            </div>
          </header>

          {children}
        </div>
      </main>

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setTransactionToEdit(null);
        }}
        onFinish={() => window.location.reload()}
        transactionToEdit={transactionToEdit}
      />

      {/* Chatbot UI Widget */}
      <ChatbotWidget />
    </div>
  );
};

export default Layout;
