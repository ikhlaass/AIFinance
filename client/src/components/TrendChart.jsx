import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
);

function buildTrendData(data) {
  const values = data.map((d) => Number(d.total) || 0);
  const avg =
    values.length > 0
      ? Math.round(values.reduce((s, v) => s + v, 0) / values.length)
      : 0;

  return {
    labels: data.map((d) => d.date),
    datasets: [
      {
        fill: true,
        label: "Pengeluaran",
        data: values,
        borderColor: "#F58220",
        backgroundColor: (context) => {
          const ctx = context.chart.ctx;
          const height = context.chart.height || 240;
          const gradient = ctx.createLinearGradient(0, 0, 0, height);
          gradient.addColorStop(0, "rgba(245, 130, 32, 0.36)");
          gradient.addColorStop(0.65, "rgba(251, 191, 36, 0.14)");
          gradient.addColorStop(1, "rgba(245, 130, 32, 0.0)");
          return gradient;
        },
        borderWidth: 2.5,
        pointBackgroundColor: "#F58220",
        pointBorderColor: "#FFFFFF",
        pointBorderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 6,
        tension: 0.42,
        cubicInterpolationMode: "monotone",
      },
      {
        fill: false,
        label: "Rata-rata",
        data: values.map(() => avg),
        borderColor: "rgba(59, 130, 246, 0.45)",
        borderWidth: 1.5,
        borderDash: [5, 5],
        pointRadius: 0,
        pointHoverRadius: 0,
      },
    ],
  };
}

const formatAxisRp = (val) => {
  const n = Number(val) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",")}jt`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
  return `${n}`;
};

const TrendChart = React.memo(() => {
  const [rawData, setRawData] = React.useState([]);

  const chartData = React.useMemo(() => {
    if (!rawData || rawData.length === 0) {
      return { labels: [], datasets: [] };
    }
    return buildTrendData(rawData);
  }, [rawData]);

  const options = React.useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          mode: "index",
          intersect: false,
          backgroundColor: "#1C1917",
          titleColor: "#FDE68A",
          bodyColor: "#FFFFFF",
          titleFont: { weight: "700", size: 11 },
          bodyFont: { weight: "800", size: 12 },
          padding: 10,
          cornerRadius: 10,
          displayColors: true,
          callbacks: {
            label: function (context) {
              const label = context.dataset.label || "";
              if (context.parsed.y === null) return label;
              const formatted = new Intl.NumberFormat("id-ID", {
                style: "currency",
                currency: "IDR",
                minimumFractionDigits: 0,
              }).format(context.parsed.y);
              return ` ${label}: ${formatted}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false, drawBorder: false },
          ticks: {
            color: "#78716C",
            font: { size: 10, weight: "700" },
            maxTicksLimit: 6,
          },
          border: { display: false },
        },
        y: {
          grid: {
            color: "rgba(28, 25, 23, 0.06)",
            drawBorder: false,
          },
          border: { display: false },
          ticks: {
            color: "#78716C",
            font: { size: 10, weight: "600" },
            maxTicksLimit: 5,
            callback: (val) => formatAxisRp(val),
          },
        },
      },
    }),
    [],
  );

  const fetchTrends = React.useCallback((signal) => {
    fetch("/api/trends", { signal })
      .then((res) => res.json())
      .then((data) => {
        if (!data.error && Array.isArray(data)) {
          setRawData(data);
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          console.error("Error fetching trend:", err);
        }
      });
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    fetchTrends(controller.signal);

    const handleChange = () => fetchTrends();
    document.addEventListener("portfolio-changed", handleChange);
    return () => {
      controller.abort();
      document.removeEventListener("portfolio-changed", handleChange);
    };
  }, [fetchTrends]);

  return (
    <div className="h-[225px] sm:h-[245px] w-full flex-1">
      {chartData.labels.length > 0 ? (
        <Line data={chartData} options={options} />
      ) : (
        <div className="h-full w-full flex items-center justify-center text-xs text-text-muted">
          Belum ada data tren pengeluaran 30 hari terakhir.
        </div>
      )}
    </div>
  );
});

export default TrendChart;
