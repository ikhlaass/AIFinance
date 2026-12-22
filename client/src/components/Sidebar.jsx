import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ReceiptText,
  Briefcase,
  HandCoins,
  PieChart,
  Settings,
  LogOut,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { NavLink } from "react-router-dom";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const menuItems = [
  { icon: LayoutDashboard, label: "Ringkasan", path: "/" },
  { icon: ReceiptText, label: "Transaksi", path: "/transactions" },
  { icon: Briefcase, label: "Aset Tracker", path: "/assets" },
  { icon: HandCoins, label: "Hutang", path: "/debts" },
  { icon: PieChart, label: "Laporan", path: "/reports" },
  { icon: Settings, label: "Pengaturan", path: "/settings" },
];

const Sidebar = ({ isOpen, onClose }) => {
  const [user, setUser] = useState({ name: "Idrus", email: "andi.ikhlas107@gmail.com" });

  useEffect(() => {
    const loadProfile = () => {
      fetch("/api/settings/overview")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.user?.name) {
            setUser({
              name: data.user.name,
              email: data.user.email || "",
            });
          }
        })
        .catch(() => {});
    };

    loadProfile();
    document.addEventListener("profile-updated", loadProfile);
    return () => document.removeEventListener("profile-updated", loadProfile);
  }, []);

  return (
    <aside
      className={cn(
        "w-60 bg-sidebar h-screen fixed left-0 top-0 flex flex-col text-text-muted border-r border-card-border z-50 transition-transform duration-300 lg:translate-x-0",
        isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full",
      )}
    >
      {/* Logo Section — Golden Circle Mark like reference */}
      <div className="p-6 pb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0 w-10 h-10 rounded-full brand-gradient flex items-center justify-center shadow-[var(--shadow-brand)]">
            <span className="font-black text-[13px] tracking-[-0.06em] text-text-main">
              AF
            </span>
          </div>
          <div className="min-w-0">
            <h1 className="text-text-main font-extrabold text-[15px] leading-none tracking-tight truncate">
              AIFinance
            </h1>
            <p className="mt-1 text-[10px] text-text-muted font-semibold tracking-wide truncate">
              Personal Wealth
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Tutup menu"
          className="lg:hidden p-2 rounded-lg hover:bg-black/5 transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="px-3.5 py-2 space-y-1.5 overflow-y-auto custom-scrollbar">
        {menuItems.map((item, index) => (
          <NavLink
            key={index}
            to={item.path || "#"}
            onClick={item.disabled ? (e) => e.preventDefault() : onClose}
            className={({ isActive }) =>
              cn(
                "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition-all duration-200 group text-[13px] font-bold",
                isActive && !item.disabled
                  ? "sidebar-nav-active shadow-xs outline-none"
                  : "hover:bg-card-alt hover:text-text-main text-text-soft",
                item.disabled && "opacity-50 cursor-not-allowed",
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors",
                    isActive
                      ? "bg-[#d96b27] text-white"
                      : "text-text-muted group-hover:text-brand",
                  )}
                >
                  <item.icon size={15} />
                </span>
                <span className="flex-1 text-left truncate">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User & Logout */}
      <div className="p-3.5 mt-auto space-y-2.5">
        <div className="flex items-center gap-3 p-3 rounded-2xl border border-card-border bg-card-alt/70">
          <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-black text-white bg-[#3b6ec2] shrink-0">
            {(user.name || "U").charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-text-main truncate">{user.name}</h4>
            <p className="text-[10px] text-text-muted truncate font-medium">
              {user.email || "-"}
            </p>
          </div>
        </div>

        <button className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all text-[11px] font-bold uppercase tracking-wider text-text-soft hover:text-rose-600 hover:bg-rose-500/10">
          <LogOut size={15} />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
