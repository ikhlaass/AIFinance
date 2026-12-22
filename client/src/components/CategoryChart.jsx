import React from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend);

const COLORFUL_RING_PALETTE = [
  "#3B82F6", // Bright Blue
  "#F58220", // Vibrant Orange
  "#22C55E", // Fresh Mint Green
  "#FBBF24", // Sunny Amber
  "#EC4899", // Rose Pink
  "#06B6D4", // Sky Cyan
];

function buildChartData(data) {
  const bgColors = data.map(
    (_, i) => COLORFUL_RING_PALETTE[i % COLORFUL_RING_PALETTE.length],
  );

  return {
    labels: data.map((d) => d.category),
    datasets: [
      {
        data: data.map((d) => Number(d.total)),
        backgroundColor: bgColors,
        borderWidth: 0,
        hoverOffset: 5,
        cutout: "74%",
        borderRadius: 10,
      },
    ],
  };
}

const CategoryChart = React.memo(({ type, label }) => {
  const [rawData, setRawData] = React.useState([]);

  const fetchCategories = React.useCallback(
    (signal) => {
      fetch(`/api/categories/${type}`, { signal })
        .then((res) => res.json())
        .then((data) => {
          if (!data.error && Array.isArray(data)) {
            setRawData(data);
          }
        })
        .catch((err) => {
          if (err.name !== "AbortError") {
            console.error(`Error fetching category stats for ${type}:`, err);
          }
        });
    },
    [type],
  );

  React.useEffect(() => {
    const controller = new AbortController();
    fetchCategories(controller.signal);

    const handleChange = () => fetchCategories();
    document.addEventListener("portfolio-changed", handleChange);
    return () => {
      controller.abort();
      document.removeEventListener("portfolio-changed", handleChange);
    };
  }, [fetchCategories]);

  const chartData = React.useMemo(() => {
    if (!rawData || rawData.length === 0) {
      return {
        labels: ["Belum ada data"],
        datasets: [
          {
            data: [100],
            backgroundColor: ["rgba(28, 25, 23, 0.08)"],
            borderWidth: 0,
            cutout: "74%",
          },
        ],
      };
    }
    return buildChartData(rawData);
  }, [rawData]);

  const options = React.useMemo(
    () => ({
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: rawData.length > 0,
          backgroundColor: "#1C1917",
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.parsed || 0);
              return ` ${ctx.label}: ${new Intl.NumberFormat("id-ID", {
                style: "currency",
                currency: "IDR",
                minimumFractionDigits: 0,
              }).format(val)}`;
            },
          },
        },
      },
      maintainAspectRatio: false,
      responsive: true,
    }),
    [rawData.length],
  );

  const legendItems = React.useMemo(() => {
    if (!rawData || rawData.length === 0) return [];
    const total = rawData.reduce((s, r) => s + Number(r.total || 0), 0);
    return rawData.slice(0, 3).map((item, idx) => ({
      name: item.category,
      total: Number(item.total || 0),
      pct: total > 0 ? Math.round((Number(item.total || 0) / total) * 100) : 0,
      color: COLORFUL_RING_PALETTE[idx % COLORFUL_RING_PALETTE.length],
    }));
  }, [rawData]);

  return (
    <div className="flex flex-col items-center justify-between gap-4 flex-1">
      <div className="relative w-36 h-36 shrink-0 transition-transform hover:scale-105 duration-300">
        <Doughnut data={chartData} options={options} />
        <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none text-center px-2">
          <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider">
            {label}
          </span>
          <span className="text-sm font-extrabold text-text-main mt-0.5 tabular-nums">
            {rawData.length > 0 ? `${rawData.length} Pos` : "0 Pos"}
          </span>
        </div>
      </div>

      {legendItems.length > 0 ? (
        <div className="w-full grid grid-cols-1 gap-1.5 pt-2 border-t border-card-border">
          {legendItems.map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-semibold text-text-soft truncate">
                  {item.name}
                </span>
              </div>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white tabular-nums shrink-0"
                style={{ backgroundColor: item.color }}
              >
                {item.pct}%
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-text-muted text-center pt-2 border-t border-card-border w-full">
          Belum ada kategori tercatat
        </p>
      )}
    </div>
  );
});

export default CategoryChart;
