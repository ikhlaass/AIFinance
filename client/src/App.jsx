import React, { lazy, Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";

const loadDashboard = () => import("./pages/Dashboard");
const loadTransactions = () => import("./pages/Transactions");
const loadAssets = () => import("./pages/Assets");
const loadDebts = () => import("./pages/Debts");
const loadReports = () => import("./pages/Reports");
const loadSettings = () => import("./pages/Settings");

const Dashboard = lazy(loadDashboard);
const Transactions = lazy(loadTransactions);
const Assets = lazy(loadAssets);
const Debts = lazy(loadDebts);
const Reports = lazy(loadReports);
const Settings = lazy(loadSettings);

const RouteFallback = () => (
  <div className="min-h-[50vh] flex items-center justify-center px-6">
    <div className="text-center">
      <p className="text-sm font-semibold text-text-muted">Memuat halaman...</p>
    </div>
  </div>
);

function App() {
  useEffect(() => {
    if (window.Telegram && window.Telegram.WebApp) {
      window.Telegram.WebApp.ready();
      window.Telegram.WebApp.expand();
    }

    // Ensure a single unified warm theme without stale dark/purple classes
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
    localStorage.removeItem("theme");
  }, []);

  useEffect(() => {
    const prefetchRoutes = () => {
      loadTransactions();
      loadAssets();
      loadDebts();
      loadReports();
      loadSettings();
    };

    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(prefetchRoutes, {
        timeout: 2000,
      });
      return () => {
        if (typeof window.cancelIdleCallback === "function") {
          window.cancelIdleCallback(idleId);
        }
      };
    }

    const timeoutId = window.setTimeout(prefetchRoutes, 1200);
    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <Router>
      <div className="w-full h-full">
        <Layout>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/assets" element={<Assets />} />
              <Route path="/debts" element={<Debts />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </Suspense>
        </Layout>
      </div>
    </Router>
  );
}

export default App;
