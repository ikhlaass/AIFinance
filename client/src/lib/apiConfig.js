const STORAGE_KEY = "aifinance_api_base_url";
const CACHE_TTL_MS = 45 * 1000;
const apiGetCache = new Map();
const inflightGets = new Map();

export const DEFAULT_NATIVE_API_URL =
  import.meta.env.VITE_API_BASE_URL || "https://aimfinance.vercel.app";

export function isNativeApp() {
  if (typeof window === "undefined") return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

function normalizeApiOrigin(raw) {
  const trimmed = String(raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getApiBaseUrl() {
  if (typeof window === "undefined") return "";
  const saved = window.localStorage.getItem(STORAGE_KEY)?.trim();
  if (saved) return normalizeApiOrigin(saved);
  // In production PWA/web builds with VITE_API_BASE_URL set, route /api/* to the cloud backend
  if (import.meta.env.VITE_API_BASE_URL) {
    return normalizeApiOrigin(import.meta.env.VITE_API_BASE_URL);
  }
  return isNativeApp() ? DEFAULT_NATIVE_API_URL : "";
}

export function setApiBaseUrl(nextUrl) {
  if (typeof window === "undefined") return "";
  const normalized = String(nextUrl || "").trim().replace(/\/+$/, "");
  clearApiCache();
  if (!normalized) {
    window.localStorage.removeItem(STORAGE_KEY);
    return getApiBaseUrl();
  }
  window.localStorage.setItem(STORAGE_KEY, normalized);
  return normalized;
}

export function clearApiCache() {
  apiGetCache.clear();
}

function shouldCacheGet(urlStr, method) {
  if (method !== "GET") return false;
  if (!urlStr.includes("/api/")) return false;
  if (urlStr.includes("force=1") || urlStr.includes("refresh=1")) return false;
  if (urlStr.includes("/api/market/suggest")) return false;
  return true;
}

function buildCachedResponse(entry) {
  return new Response(entry.bodyText, {
    status: entry.status,
    statusText: entry.statusText,
    headers: { "Content-Type": entry.contentType || "application/json" },
  });
}

export function installNativeApiInterceptor() {
  if (typeof window === "undefined" || window.__aifinanceFetchPatched) return;
  window.__aifinanceFetchPatched = true;

  const originalFetch = window.fetch.bind(window);

  // Clear cache whenever app signals data mutations
  window.addEventListener("online", clearApiCache);
  document.addEventListener("portfolio-changed", clearApiCache);
  document.addEventListener("profile-updated", clearApiCache);

  window.fetch = async (input, init = {}) => {
    const base = getApiBaseUrl();
    let finalInput = input;
    let urlStr = typeof input === "string" ? input : input?.url || "";
    const method = String(init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();

    if (base) {
      if (typeof input === "string" && input.startsWith("/api/")) {
        urlStr = `${base}${input}`;
        finalInput = urlStr;
      } else if (input instanceof Request && input.url) {
        try {
          const parsed = new URL(input.url);
          if (parsed.pathname.startsWith("/api/") && parsed.origin === window.location.origin) {
            urlStr = `${base}${parsed.pathname}${parsed.search}`;
            finalInput = new Request(urlStr, input);
          }
        } catch {
          // keep original request
        }
      }
    }

    // Mutating requests invalidate cached GET responses so subsequent reads hit fresh Supabase data
    if (urlStr.includes("/api/") && method !== "GET" && method !== "HEAD") {
      clearApiCache();
      try {
        const res = await originalFetch(finalInput, init);
        clearApiCache();
        return res;
      } catch (err) {
        clearApiCache();
        throw err;
      }
    }

    // Instant in-memory cache + in-flight deduplication for GET /api/...
    if (shouldCacheGet(urlStr, method)) {
      const now = Date.now();
      const cached = apiGetCache.get(urlStr);
      if (cached && now - cached.timestamp < CACHE_TTL_MS) {
        return buildCachedResponse(cached);
      }

      if (inflightGets.has(urlStr)) {
        const entry = await inflightGets.get(urlStr);
        return buildCachedResponse(entry);
      }

      // Never forward a caller's AbortSignal into the shared in-flight fetch,
      // otherwise React StrictMode's unmount abort cancels both callers.
      const sharedInit = init ? { ...init } : {};
      if ("signal" in sharedInit) {
        delete sharedInit.signal;
      }

      const pending = originalFetch(finalInput, sharedInit)
        .then(async (res) => {
          const bodyText = await res.text();
          const entry = {
            bodyText,
            status: res.status,
            statusText: res.statusText,
            contentType: res.headers.get("Content-Type") || "application/json",
            timestamp: Date.now(),
          };
          if (res.ok) {
            apiGetCache.set(urlStr, entry);
          }
          return entry;
        })
        .finally(() => {
          inflightGets.delete(urlStr);
        });

      inflightGets.set(urlStr, pending);
      const entry = await pending;
      return buildCachedResponse(entry);
    }

    return originalFetch(finalInput, init);
  };
}

export function prefetchCoreApis() {
  if (typeof window === "undefined") return;
  const endpoints = [
    "/api/dashboard/summary",
    "/api/wallets",
    "/api/transactions",
    "/api/trends",
    "/api/categories/expense",
    "/api/categories/income",
    "/api/assets",
    "/api/debts",
    "/api/debts/installments?limit=6",
    "/api/reports/overview?period=this-month",
    "/api/settings/overview",
  ];
  const run = () => {
    endpoints.forEach((ep) => {
      window.fetch(ep).catch(() => {});
    });
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 2000 });
  } else {
    window.setTimeout(run, 800);
  }
}
