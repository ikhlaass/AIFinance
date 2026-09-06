import React from "react";
import { Plus, Minus } from "lucide-react";

const TransactionItem = React.memo(({ type, description, date, amount }) => {
  const isIncome = type === "income";

  return (
    <div className="flex items-center gap-3 sm:gap-4 py-3 px-3.5 sm:py-4 sm:px-6 rounded-2xl bg-card border border-card-border hover:border-primary/30 transition-all shadow-[0_10px_28px_rgba(15,23,42,0.08)] hover:shadow-[0_14px_36px_rgba(15,23,42,0.10)]">
      <div
        className={`p-1.5 sm:p-2 rounded-lg shrink-0 ${isIncome ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"}`}
      >
        {isIncome ? <Plus size={18} className="sm:w-5 sm:h-5" /> : <Minus size={18} className="sm:w-5 sm:h-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="text-xs sm:text-sm font-medium text-text-main truncate">{description}</h4>
        <span className="text-[9px] sm:text-[10px] text-text-muted uppercase tracking-widest block truncate">
          {date}
        </span>
      </div>
      <div
        className={`text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 tabular-nums ${isIncome ? "text-emerald-500" : "text-rose-500"}`}
      >
        {isIncome ? "+" : "-"}Rp{amount}
      </div>
    </div>
  );
});

export default TransactionItem;
