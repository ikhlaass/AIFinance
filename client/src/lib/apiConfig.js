const STORAGE_KEY = "aifinance_api_base_url";
const SWR_CACHE_KEY = "aifinance_swr_cache_v1";
const CACHE_TTL_MS = 60 * 1000;
const apiGetCache = new Map();
const inflightGets = new Map();

export const DEFAULT_NATIVE_API_URL =
  import.meta.env.VITE_API_BASE_URL || "https://aimfinance.vercel.app";

function hydrateSwrCache() {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(SWR_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const now = Date.now();
    Object.entries(parsed).forEach(([key, entry]) => {
      if (entry && typeof entry.bodyText === "string" && now - entry.timestamp < 5 * 60 * 1000) {
        apiGetCache.set(key, entry);
      }
    });
  } catch {
    // ignore storage errors
  }
}

let persistTimer = null;
function schedulePersistSwrCache() {
  if (typeof window === "undefined" || persistTimer) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    try {
      const obj = {};
      apiGetCache.forEach((entry, key) => {
        if (entry.bodyText.length < 120_000) {
          obj[key] = entry;
        }
      });
      window.localStorage.setItem(SWR_CACHE_KEY, JSON.stringify(obj));
    } catch {
      // ignore quota errors
    }
  }, 400);
}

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
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(SWR_CACHE_KEY);
    } catch {
      // ignore
    }
  }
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

function fetchAndStore(originalFetch, finalInput, init, cacheKey) {
  if (inflightGets.has(cacheKey)) {
    return inflightGets.get(cacheKey);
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
        apiGetCache.set(cacheKey, entry);
        schedulePersistSwrCache();
      }
      return entry;
    })
    .finally(() => {
      inflightGets.delete(cacheKey);
    });

  inflightGets.set(cacheKey, pending);
  return pending;
}

export function installNativeApiInterceptor() {
  if (typeof window === "undefined" || window.__aifinanceFetchPatched) return;
  window.__aifinanceFetchPatched = true;

  hydrateSwrCache();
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

    // Stale-While-Revalidate cache + in-flight deduplication for GET /api/...
    if (shouldCacheGet(urlStr, method)) {
      const now = Date.now();
      const cached = apiGetCache.get(urlStr);
      if (cached) {
        // Serve instantly (0ms), and refresh silently in background if stale
        if (now - cached.timestamp >= CACHE_TTL_MS) {
          fetchAndStore(originalFetch, finalInput, init, urlStr).catch(() => {});
        }
        return buildCachedResponse(cached);
      }

      const entry = await fetchAndStore(originalFetch, finalInput, init, urlStr);
      return buildCachedResponse(entry);
    }

    return originalFetch(finalInput, init);
  };
}

export function prefetchCoreApis() {
  if (typeof window === "undefined") return;
  const endpoints = [
    "/api/transactions",
    "/api/assets",
    "/api/debts",
    "/api/debts/installments?limit=6",
    "/api/reports/overview?period=this-month",
  ];

  // Wait until the active screen finishes loading so we never flood serverless DB connections
  window.setTimeout(async () => {
    for (const ep of endpoints) {
      const base = getApiBaseUrl();
      const key = base ? `${base}${ep}` : ep;
      if (apiGetCache.has(key)) continue;
      try {
        await window.fetch(ep);
      } catch {
        // ignore prefetch errors
      }
    }
  }, 2500);
}
