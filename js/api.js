// Returns V2 — shared browser module (classic script)
const mfapiPending = new Map();

async function mfapiFetch(url) {
  if (mfapiPending.has(url)) return mfapiPending.get(url);
  const request = (async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          const error = new Error("MFAPI HTTP " + response.status);
          error.retryable = response.status >= 500 || response.status === 429;
          throw error;
        }
        let data = await response.json();
        if (Array.isArray(data)) data = data.filter(item => item && /^\d{1,12}$/.test(String(item.schemeCode)) && typeof item.schemeName === "string");
        return { ok: true, status: response.status, json: async () => JSON.parse(JSON.stringify(data)) };
      } catch (error) {
        if (attempt || error.retryable === false) throw error;
      } finally { clearTimeout(timer); }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  })();
  mfapiPending.set(url, request);
  try { return await request; } finally { mfapiPending.delete(url); }
}
