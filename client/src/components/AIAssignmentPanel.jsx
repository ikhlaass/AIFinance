import React, { useEffect, useState } from "react";
import {
  Zap,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  RotateCw,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const toRp = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(Number(value || 0))
    .replace("IDR", "Rp");

const AIAssignmentPanel = () => {
  const [isAutoAssignEnabled, setIsAutoAssignEnabled] = useState(true);
  const [logs, setLogs] = useState([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    avgConfidence: 0,
    successCount: 0,
  });

  useEffect(() => {
    fetchAssignmentLogs();
  }, []);

  const fetchAssignmentLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const res = await fetch("/api/ai/assignment-logs?limit=10");
      const data = await res.json();

      if (data.success) {
        setLogs(data.logs || []);

        const total = data.logs.length;
        const avgConfidence =
          total > 0
            ? (data.logs.reduce(
                (sum, log) => sum + Number(log.confidence || 0),
                0,
              ) /
                total) *
              100
            : 0;
        const successCount = data.logs.filter(
          (log) => Number(log.confidence || 0) >= 0.75,
        ).length;

        setStats({
          total,
          avgConfidence: avgConfidence.toFixed(0),
          successCount,
        });
      }
    } catch (err) {
      console.error("Failed to fetch assignment logs:", err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleToggleAutoAssign = () => {
    setIsAutoAssignEnabled((value) => !value);
  };

  const getMethodBadge = (method) => {
    const badges = {
      deterministic_single_wallet: {
        label: "Single Wallet",
        color:
          "bg-brand/15 text-brand dark:bg-brand/10 dark:text-white",
        icon: "⚡",
      },
      deterministic_scored: {
        label: "Scored",
        color:
          "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200",
        icon: "📊",
      },
      llm_fallback: {
        label: "LLM Fallback",
        color:
          "bg-purple-100 text-purple-800 dark:bg-purple-500/10 dark:text-purple-200",
        icon: "🤖",
      },
      manual_override: {
        label: "Manual",
        color:
          "bg-orange-100 text-orange-800 dark:bg-orange-500/10 dark:text-orange-200",
        icon: "✋",
      },
      pending_review: {
        label: "Pending",
        color:
          "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/10 dark:text-yellow-200",
        icon: "⏳",
      },
    };

    return (
      badges[method] || {
        label: method,
        color:
          "bg-gray-100 text-gray-800 dark:bg-gray-500/10 dark:text-gray-200",
        icon: "?",
      }
    );
  };

  const getConfidenceTone = (confidence) => {
    const pct = Number(confidence || 0) * 100;
    if (pct >= 75)
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-200";
    if (pct >= 50)
      return "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-200";
    return "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-200";
  };

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="rounded-[1.5rem] border border-card-border bg-card/95 card-gradient p-5 md:p-6 shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-yellow-500/15 bg-yellow-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-yellow-600 dark:text-yellow-200">
              <Sparkles className="h-3.5 w-3.5" />
              AI Assignment
            </div>
            <div>
              <h2 className="flex items-center gap-3 text-2xl md:text-3xl font-black tracking-tight text-foreground">
                <Zap className="w-7 h-7 text-yellow-500" />
                AI Assignment Control
              </h2>
              <p className="mt-2 max-w-2xl text-sm md:text-[15px] leading-6 text-muted-foreground">
                Mengatur pemasangan dompet otomatis dari transaksi Telegram,
                dengan hasil yang tetap bisa direview manual kalau keyakinannya
                belum cukup.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-card-border bg-background/80 px-4 py-3 md:min-w-[260px]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Auto-Assign Mode
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {isAutoAssignEnabled
                    ? "Aktif dan berjalan"
                    : "Nonaktif, manual review"}
                </p>
              </div>
              <button
                onClick={handleToggleAutoAssign}
                aria-label="Toggle auto assign"
                className={cn(
                  "relative inline-flex h-8 w-16 items-center rounded-full border transition-colors",
                  isAutoAssignEnabled
                    ? "border-emerald-500/30 bg-emerald-500"
                    : "border-border bg-muted",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform",
                    isAutoAssignEnabled ? "translate-x-9" : "translate-x-1",
                  )}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-card-border bg-card/95 card-gradient p-4 shadow-[0_8px_22px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Total Assignments
              </p>
              <p className="mt-2 text-3xl font-black text-foreground">
                {stats.total}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand/10 text-brand">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-card-border bg-card/95 card-gradient p-4 shadow-[0_8px_22px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                High Confidence
              </p>
              <p className="mt-2 text-3xl font-black text-foreground">
                {stats.successCount}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-card-border bg-card/95 card-gradient p-4 shadow-[0_8px_22px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Avg Confidence
              </p>
              <p className="mt-2 text-3xl font-black text-foreground">
                {stats.avgConfidence}%
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600">
              <AlertCircle className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[1.5rem] border border-card-border bg-card/95 card-gradient p-5 md:p-6 shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-black tracking-tight text-foreground">
              Recent Assignments
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Riwayat pemetaan transaksi Telegram ke dompet.
            </p>
          </div>
          <button
            onClick={fetchAssignmentLogs}
            disabled={isLoadingLogs}
            className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/15 disabled:opacity-50"
          >
            <RotateCw
              className={cn("w-4 h-4", isLoadingLogs && "animate-spin")}
            />
            Refresh
          </button>
        </div>

        {isLoadingLogs && (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">Loading logs...</p>
          </div>
        )}

        {!isLoadingLogs && logs.length === 0 && (
          <div className="py-10 text-center text-muted-foreground">
            No assignment logs yet. Transactions from Telegram will appear here.
          </div>
        )}

        {!isLoadingLogs && logs.length > 0 && (
          <div className="space-y-3">
            {logs.map((log) => {
              const badge = getMethodBadge(log.method);
              const isExpanded = expandedLogId === log.id;
              const confidence = Number(log.confidence || 0);

              return (
                <div
                  key={log.id}
                  className="overflow-hidden rounded-2xl border border-card-border bg-background/60 transition-all hover:-translate-y-[1px] hover:shadow-[0_8px_20px_rgba(15,23,42,0.05)]"
                >
                  <button
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-accent/40"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide",
                          badge.color,
                        )}
                      >
                        {badge.icon} {badge.label}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {log.type === "expense" ? "Pengeluaran" : "Pemasukan"}{" "}
                          {toRp(log.amount)}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {log.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-bold",
                          getConfidenceTone(confidence),
                        )}
                      >
                        {(confidence * 100).toFixed(0)}%
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-foreground">
                          {new Date(log.createdAt).toLocaleDateString("id-ID")}
                        </p>
                      </div>
                      <ChevronDown
                        className={cn(
                          "w-5 h-5 text-muted-foreground transition-transform",
                          isExpanded && "rotate-180",
                        )}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="space-y-3 border-t border-card-border bg-accent/20 px-4 py-4">
                      <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                            Category
                          </p>
                          <p className="font-medium text-foreground">
                            {log.category}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                            Wallet
                          </p>
                          <p className="font-medium text-foreground">
                            ID: {log.chosenWalletId}
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                            Reason
                          </p>
                          <p className="font-medium leading-6 text-foreground">
                            {log.reason}
                          </p>
                        </div>
                      </div>

                      {log.candidates && log.candidates.length > 0 && (
                        <div className="rounded-xl border border-card-border bg-background/70 p-3">
                          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                            Candidates Scored
                          </p>
                          <div className="space-y-1">
                            {log.candidates.slice(0, 3).map((c, idx) => (
                              <div
                                key={idx}
                                className="flex justify-between text-xs"
                              >
                                <span className="font-medium text-foreground">
                                  {c.name}
                                </span>
                                <span className="font-semibold text-muted-foreground">
                                  {(Number(c.confidence) * 100).toFixed(0)}%
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-card-border bg-accent/20 p-4 md:p-5">
        <p className="text-sm leading-6 text-foreground">
          <strong>💡 How it works:</strong> AI membaca transaksi Telegram,
          memberi skor kecocokan ke dompet yang ada, lalu otomatis memasangkan
          kalau keyakinannya cukup tinggi. Kalau belum, transaksi masuk review
          manual.
        </p>
      </div>
    </div>
  );
};

export default AIAssignmentPanel;
