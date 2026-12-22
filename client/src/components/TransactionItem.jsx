import React from "react";
import { ArrowUpRight, ArrowDownRight, Tag, Wallet } from "lucide-react";

const formatValue = (amt) => {
  if (amt === undefined || amt === null) return "0";
  if (typeof amt === "string") {
    const trimmed = amt.trim();
    // Already formatted with Indonesian thousand dots and no trailing decimal zeros (e.g. "42.000")
    if (/^\d{1,3}(\.\d{3})+$/.test(trimmed)) {
      return trimmed;
    }
    const parsed = Number(trimmed);
    if (!Number.isNaN(parsed)) {
      return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
        Math.abs(parsed),
      );
    }
    return trimmed;
  }
  const num = Number(amt);
  if (Number.isNaN(num)) return String(amt);
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    Math.abs(num),
  );
};

const getBadgeColor = (type, category) => {
  if (type === "income") {
    return "bg-[#22C55E] text-white";
  }
  const cat = String(category || "").toLowerCase();
  if (cat.includes("makan") || cat.includes("kopi") || cat.includes("food")) {
    return "bg-[#F58220] text-white";
  }
  if (cat.includes("transport") || cat.includes("bensin") || cat.includes("parkir")) {
    return "bg-[#3B82F6] text-white";
  }
  if (cat.includes("belanja") || cat.includes("shop")) {
    return "bg-[#EC4899] text-white";
  }
  if (cat.includes("tagihan") || cat.includes("listrik") || cat.includes("cicilan")) {
    return "bg-[#F59E0B] text-white";
  }
  if (cat.includes("invest")) {
    return "bg-[#06B6D4] text-white";
  }
  return "bg-[#FB7185] text-white";
};

const TransactionItem = React.memo(
  ({ type, description, category, walletName, date, amount }) => {
    const isIncome = type === "income";
    const badgeClass = getBadgeColor(type, category);

    return (
      <div className="group relative flex items-center justify-between gap-3 py-2.5 px-3 rounded-2xl bg-card-alt/65 border border-card-border hover:border-brand/35 transition-all duration-200">
        {/* Left Side: Colorful Circular Icon & Details */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${badgeClass}`}
          >
            {isIncome ? (
              <ArrowUpRight size={16} className="stroke-[2.6]" />
            ) : (
              <ArrowDownRight size={16} className="stroke-[2.6]" />
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <h4 className="text-xs sm:text-sm font-bold text-text-main truncate group-hover:text-brand transition-colors">
              {description || category || "Transaksi"}
            </h4>

            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <span className="text-[10px] sm:text-[11px] font-medium text-text-muted truncate">
                {date}
              </span>

              {category && category !== description && (
                <>
                  <span className="text-text-muted/40 text-[9px]">•</span>
                  <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-semibold text-text-soft bg-card px-1.5 py-0.5 rounded-full border border-card-border/70 truncate">
                    <Tag size={9} className="text-text-muted shrink-0" />
                    <span className="truncate">{category}</span>
                  </span>
                </>
              )}

              {walletName && (
                <>
                  <span className="text-text-muted/40 text-[9px] hidden sm:inline">•</span>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-medium text-text-muted truncate">
                    <Wallet size={9} className="shrink-0" />
                    <span className="truncate">{walletName}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Amount */}
        <div className="text-right shrink-0">
          <span
            className={`text-xs sm:text-sm font-extrabold tracking-tight tabular-nums whitespace-nowrap block ${
              isIncome ? "text-[#16A34A]" : "text-text-main"
            }`}
          >
            {isIncome ? "+" : "-"}Rp {formatValue(amount)}
          </span>
        </div>
      </div>
    );
  },
);

TransactionItem.displayName = "TransactionItem";

export default TransactionItem;
