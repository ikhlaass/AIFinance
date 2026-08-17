import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Bot,
  PlusCircle,
  ReceiptText,
  Briefcase,
  HandCoins,
  PieChart,
  Settings,
  LogOut,
  ChevronRight,
  Sun,
  Moon,
  X,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { NavLink } from "react-router-dom";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const formatRp = (num) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  })
    .format(Math.round(Number(num) || 0))
    .replace("IDR", "Rp");

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/" },
  { icon: ReceiptText, label: "Transaksi", path: "/transactions" },
  { icon: Briefcase, label: "Aset Tracker", path: "/assets" },
  { icon: HandCoins, label: "Hutang", path: "/debts" },
  { icon: PieChart, label: "Laporan", path: "/reports" },
  { icon: Settings, label: "Pengaturan", path: "/settings" },
];

const Sidebar = ({ theme, toggleTheme, isOpen, onClose }) => {
  const isLight = theme === "light";
  const [netWorth, setNetWorth] = useState(null);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/dashboard/summary")
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data && !data.error) setNetWorth(data.net_worth);
      })
      .catch(() => {});

    const handlePortfolioChanged = () => {
      fetch("/api/dashboard/summary")
        .then((res) => res.json())
        .then((data) => {
          if (isMounted && data && !data.error) setNetWorth(data.net_worth);
        })
        .catch(() => {});
    };
    document.addEventListener("portfolio-changed", handlePortfolioChanged);
    return () => {
      isMounted = false;
      document.removeEventListener("portfolio-changed", handlePortfolioChanged);
    };
  }, []);

  return (
    <aside
      className={cn(
        "w-64 bg-sidebar h-screen fixed left-0 top-0 flex flex-col text-gray-400 border-r border-card-border z-50 transition-transform duration-300 lg:translate-x-0",
        isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full",
      )}
    >
      {/* Logo Section */}
      <div className="p-7 pb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0 w-12 h-12 rounded-[1.1rem] brand-gradient p-[1px] shadow-[0_10px_30px_rgba(79,70,229,0.4)]">
            <div
              className={cn(
                "relative w-full h-full rounded-[1.05rem] flex items-center justify-center overflow-hidden transition-colors duration-300 border",
                isLight
                  ? "bg-white border-slate-200 text-slate-900"
                  : "bg-slate-950/70 border-white/10 backdrop-blur-md text-white",
              )}
            >
              <div
                className={cn(
                  "absolute -right-1 -top-1 w-5 h-5 rounded-full blur-sm",
                  isLight ? "bg-brand/10" : "bg-accent/20",
                )}
              ></div>
              <span
                className={cn(
                  "relative font-black text-[15px] tracking-[-0.08em] leading-none",
                  isLight ? "text-slate-900" : "text-white",
                )}
              >
                AF
              </span>
            </div>
          </div>
          <div className="min-w-0">
            <h1 className="text-text-main font-black text-[15px] leading-none uppercase tracking-[0.22em] truncate">
              AIFinance
            </h1>
            <p className="mt-1 text-[10px] text-text-muted font-bold uppercase tracking-[0.3em] truncate">
              Finance Automation
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className={cn(
            "lg:hidden p-2 rounded-lg transition-colors",
            isLight ? "hover:bg-slate-100" : "hover:bg-white/5",
          )}
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="px-4 py-2 space-y-1 overflow-y-auto custom-scrollbar">
        {menuItems.map((item, index) => (
          <NavLink
            key={index}
            to={item.path || "#"}
            onClick={item.disabled ? (e) => e.preventDefault() : onClose}
            className={({ isActive }) =>
              cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group text-sm font-bold",
                isActive && !item.disabled
                  ? isLight
                    ? "brand-gradient-soft text-brand border border-brand/20 shadow-sm outline-none"
                    : "brand-gradient-soft text-brand border border-brand/25 shadow-lg outline-none"
                  : isLight
                    ? "hover:bg-slate-100 hover:text-slate-800 text-slate-500"
                    : "hover:bg-sidebar-active/50 hover:text-gray-200 text-gray-400",
                item.disabled && "opacity-50 cursor-not-allowed",
              )
            }
          >
            <item.icon
              size={18}
              className={cn(
                "transition-colors",
                isLight
                  ? "text-slate-400 group-hover:text-brand"
                  : "text-gray-500 group-hover:text-brand",
              )}
            />
            <span className="flex-1 text-left">{item.label}</span>
            {item.badge && (
              <span className="bg-brand/10 text-brand text-[10px] px-1.5 py-0.5 rounded-md border border-brand/20">
                {item.badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Net Worth Snapshot */}
      <div className="flex-1 min-h-[40px] px-4 flex flex-col justify-center relative overflow-hidden">
        <div
          className={cn(
            "absolute w-40 h-40 rounded-full blur-3xl -z-10",
            isLight ? "bg-brand/10" : "bg-brand/15",
          )}
          style={{ left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
        />
        <NavLink
          to="/"
          onClick={onClose}
          className={cn(
            "rounded-2xl border p-4 transition-all group",
            isLight
              ? "bg-slate-50 border-slate-200 hover:border-brand/40"
              : "bg-sidebar-active/30 border-card-border hover:border-brand/40",
          )}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">
              Kekayaan Bersih
            </span>
            <div
              className={cn(
                "w-6 h-6 rounded-lg flex items-center justify-center",
                netWorth >= 0
                  ? "bg-emerald-500/10 text-emerald-500"
                  : "bg-rose-500/10 text-rose-500",
              )}
            >
              {netWorth >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            </div>
          </div>
          <p className="text-lg font-black text-text-main tracking-tight truncate">
            {netWorth === null ? "…" : formatRp(netWorth)}
          </p>
        </NavLink>
      </div>

      {/* Theme Toggle & User */}
      <div className="p-4 mt-auto space-y-4">
        <button
          onClick={toggleTheme}
          className={cn(
            "w-full flex items-center justify-between px-4 py-3 rounded-2xl border transition-all group",
            isLight
              ? "bg-slate-50 border-slate-200 hover:border-brand/40"
              : "bg-sidebar-active/30 border-card-border hover:border-brand/40",
          )}
        >
          <div className="flex items-center gap-3">
            {theme === "dark" ? (
              <Moon size={18} className="text-brand" />
            ) : (
              <Sun size={18} className="text-amber-400" />
            )}
            <span
              className={cn(
                "text-xs font-bold uppercase tracking-widest",
                isLight ? "text-slate-600" : "text-gray-300",
              )}
            >
              {theme === "dark" ? "Dark Mode" : "Light Mode"}
            </span>
          </div>
          <div
            className={cn(
              "w-8 h-4 rounded-full relative transition-all",
              theme === "dark" ? "bg-brand" : "bg-gray-300",
            )}
          >
            <div
              className={cn(
                "absolute top-1 w-2 h-2 bg-white rounded-full transition-all",
                theme === "dark" ? "right-1" : "left-1",
              )}
            />
          </div>
        </button>

        <div
          className={cn(
            "flex items-center gap-3 p-4 rounded-2xl border transition-colors group cursor-pointer shadow-sm",
            isLight
              ? "bg-slate-50 border-slate-200 hover:border-brand/40"
              : "bg-sidebar-active/30 border-card-border hover:border-brand/40",
          )}
        >
          <div
            className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black text-white brand-gradient",
              isLight ? "" : "",
            )}
          >
            I
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-bold text-text-main truncate">Idrus</h4>
            <p className="text-[10px] text-text-muted truncate font-medium">
              andiikhl***@gmail.com
            </p>
          </div>
        </div>

        <button
          className={cn(
            "w-full flex items-center gap-3 px-4 py-4 rounded-xl transition-all text-xs font-bold uppercase tracking-widest",
            isLight
              ? "text-slate-500 hover:text-rose-500 hover:bg-rose-50"
              : "text-gray-500 hover:text-rose-400 hover:bg-rose-400/5",
          )}
        >
          <LogOut size={16} />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
