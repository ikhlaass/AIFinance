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
import { formatRp as toRp } from "../lib/format";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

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
        color: "bg-[#F58220]/15 text-[#C25313]",
      },
      deterministic_scored: {
        label: "Scored",
        color: "bg-[#22C55E]/15 text-[#065F46]",
      },
      llm_fallback: {
        label: "LLM Fallback",
        color: "bg-[#3B82F6]/15 text-[#1E3A8A]",
      },
      manual_override: {
        label: "Manual",
        color: "bg-[#F59E0B]/15 text-[#92400E]",
      },
      pending_review: {
        label: "Pending",
        color: "bg-[#EC4899]/15 text-[#BE185D]",
      },
    };

    return (
      badges[method] || {
        label: method,
        color: "bg-card-alt text-text-soft",
      }
    );
  };

  const getConfidenceTone = (confidence) => {
    const pct = Number(confidence || 0) * 100;
    if (pct >= 75) {
      return "bg-[#22C55E]/15 text-[#065F46] border-[#34D399]/30";
    }
    if (pct >= 50) {
      return "bg-[#F59E0B]/15 text-[#92400E] border-[#FBBF24]/30";
    }
    return "bg-[#EC4899]/15 text-[#BE185D] border-[#F472B6]/30";
  };

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Control Banner */}
      <div className="surface-card-lg p-5 sm:p-6 min-w-0">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F58220]/25 bg-[#F58220]/12 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#C25313]">
              <Sparkles className="h-3.5 w-3.5" />
              AI Wallet Routing
            </div>
            <div>
              <h3 className="flex items-center gap-2 text-lg sm:text-xl font-extrabold tracking-tight text-text-main">
                <Zap className="w-5 h-5 text-[#D96B27]" />
                AI Assignment Control
              </h3>
              <p className="mt-1 max-w-2xl text-xs sm:text-sm leading-relaxed text-text-muted">
                Memetakan dompet otomatis untuk transaksi AI berdasarkan riwayat &
                skor kecocokan, tetap aman direview manual saat keyakinan rendah.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-card-border bg-card-alt/80 px-4 py-3 md:min-w-[250px] shrink-0">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-text-muted">
                  Auto-Assign Mode
                </p>
                <p className="mt-0.5 text-xs sm:text-sm font-bold text-text-main">
                  {isAutoAssignEnabled
                    ? "Aktif & Otomatis"
                    : "Manual Review"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleAutoAssign}
                aria-label="Toggle auto assign"
                className={cn(
                  "relative inline-flex h-8 w-14 items-center rounded-full border transition-colors cursor-pointer",
                  isAutoAssignEnabled
                    ? "border-[#22C55E]/40 bg-[#22C55E]"
                    : "border-card-border bg-card",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform",
                    isAutoAssignEnabled ? "translate-x-7" : "translate-x-1",
                  )}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Colorful Gradient KPI Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4 min-w-0">
        <div className="rounded-[1.35rem] border border-[#60A5FA]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F2F8FE] to-[#DCEBFF] p-3 sm:p-5 flex items-center justify-between gap-2 shadow-[var(--shadow-card)] min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A] truncate">
              Total Log
            </p>
            <p className="mt-1.5 text-xl sm:text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {stats.total}
            </p>
          </div>
          <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
        </div>

        <div className="rounded-[1.35rem] border border-[#34D399]/35 bg-gradient-to-b from-[#FAF9F6] via-[#F3FCF7] to-[#D1FAE5] p-3 sm:p-5 flex items-center justify-between gap-2 shadow-[var(--shadow-card)] min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#065F46] truncate">
              Akurasi Tinggi
            </p>
            <p className="mt-1.5 text-xl sm:text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {stats.successCount}
            </p>
          </div>
          <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0">
            <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
        </div>

        <div className="rounded-[1.35rem] border border-[#FDBA74]/40 bg-gradient-to-b from-[#FAF9F6] via-[#FFF8F1] to-[#FFEDD5] p-3 sm:p-5 flex items-center justify-between gap-2 shadow-[var(--shadow-card)] min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#9A3412] truncate">
              Rata Confidence
            </p>
            <p className="mt-1.5 text-xl sm:text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {stats.avgConfidence}%
            </p>
          </div>
          <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#F58220] text-white flex items-center justify-center shrink-0">
            <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
        </div>
      </div>

      {/* Recent Logs Card */}
      <div className="surface-card-lg p-5 sm:p-6 min-w-0">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-base sm:text-lg font-extrabold tracking-tight text-text-main truncate">
              Riwayat Pemetaan AI Terbaru
            </h4>
            <p className="mt-0.5 text-xs text-text-muted truncate">
              Log pemilihan dompet otomatis oleh mesin AI
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAssignmentLogs}
            disabled={isLoadingLogs}
            className="inline-flex items-center gap-1.5 rounded-full border border-card-border bg-card-alt px-3.5 py-2 text-xs font-bold text-text-main transition-colors hover:border-[#D96B27]/50 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RotateCw
              className={cn("w-3.5 h-3.5 text-[#D96B27]", isLoadingLogs && "animate-spin")}
            />
            Refresh
          </button>
        </div>

        {isLoadingLogs && (
          <div className="py-10 text-center">
            <p className="text-sm text-text-muted">Memuat log AI...</p>
          </div>
        )}

        {!isLoadingLogs && logs.length === 0 && (
          <div className="py-10 text-center rounded-2xl border border-dashed border-card-border bg-card-alt/50 text-xs sm:text-sm text-text-muted">
            Belum ada log assignment. Pemetaan transaksi oleh AI akan tampil di sini.
          </div>
        )}

        {!isLoadingLogs && logs.length > 0 && (
          <div className="space-y-2.5">
            {logs.map((log) => {
              const badge = getMethodBadge(log.method);
              const isExpanded = expandedLogId === log.id;
              const confidence = Number(log.confidence || 0);

              return (
                <div
                  key={log.id}
                  className="overflow-hidden rounded-2xl border border-card-border bg-card-alt/65 transition-all hover:bg-card"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide",
                          badge.color,
                        )}
                      >
                        {badge.label}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs sm:text-sm font-bold text-text-main">
                          {log.type === "expense" ? "Pengeluaran" : "Pemasukan"}{" "}
                          {toRp(log.amount)}
                        </p>
                        <p className="truncate text-xs text-text-muted">
                          {log.description || log.category}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <div
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums",
                          getConfidenceTone(confidence),
                        )}
                      >
                        {(confidence * 100).toFixed(0)}%
                      </div>
                      <p className="hidden sm:block text-xs font-semibold text-text-soft tabular-nums">
                        {new Date(log.createdAt).toLocaleDateString("id-ID")}
                      </p>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 text-text-muted transition-transform",
                          isExpanded && "rotate-180",
                        )}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="space-y-3 border-t border-card-border bg-card px-4 py-4">
                      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Kategori
                          </p>
                          <p className="font-bold text-text-main mt-0.5">
                            {log.category}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Dompet Terpilih
                          </p>
                          <p className="font-bold text-text-main mt-0.5">
                            ID #{log.chosenWalletId}
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Alasan AI
                          </p>
                          <p className="font-medium leading-relaxed text-text-soft mt-0.5">
                            {log.reason}
                          </p>
                        </div>
                      </div>

                      {log.candidates && log.candidates.length > 0 && (
                        <div className="rounded-xl border border-card-border bg-card-alt/60 p-3">
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Kandidat Dompet
                          </p>
                          <div className="space-y-1">
                            {log.candidates.slice(0, 3).map((c, idx) => (
                              <div
                                key={idx}
                                className="flex justify-between text-xs"
                              >
                                <span className="font-semibold text-text-main">
                                  {c.name}
                                </span>
                                <span className="font-bold text-text-soft tabular-nums">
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
    </div>
  );
};

export default AIAssignmentPanel;
