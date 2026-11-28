// WAAFELSS follows iOS App Config, validated localStorage cache, and packaged fallback. 2026-11-28.
const version = encodeURIComponent(globalThis.window?.__AMBULANCE_ASSET_VERSION || 'asset-20261128-ios-waafelss-1');
const [{ default:fallback }, engine] = await Promise.all([
  import(`./waafelss_fallback.js?ver=${version}`), import(`./waafelss_engine.js?ver=${version}`)
]);
const KEY = 'amb_waafelss_v1', ID = 'helpers.waafelss';
let pending = null;
async function track(method, ...args) {
  try { const mod = await import(`./resource_status.js?ver=${version}`); mod[method]?.(ID, ...args); } catch (_) {}
}
export async function getWaafelssHelper() {
  if (pending) return pending;
  pending = load();
  try { return await pending; } finally { pending = null; }
}
async function load() {
  let cfg;
  try {
    const mod = window.__AMBULANCE_SHARED_MODULES?.appConfigData || await import(`./app_config_data.js?ver=${version}`);
    cfg = (await mod.getAppConfig())?.waafelss;
  } catch (_) {}
  const use = (data, source) => {
    const details = { active_version:data.version, active_schema_version:data.schema_version };
    track(source === 'remote' ? 'markDownloaded' : 'markUsed', ...(source === 'remote' ? ['remote',details] : [source,details]));
    return data;
  };
  engine.validateWaafelss(fallback, fallback);
  if (!cfg || cfg.enabled !== true) return use(fallback,'bundled');
  let cached;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.url === cfg.url) cached = engine.validateWaafelss(saved.data,fallback);
  } catch (_) {}
  try {
    const url = new URL(cfg.url);
    if (url.protocol !== 'https:' || url.username || url.password || !cfg.version || cfg.schema_version !== fallback.schema_version) throw new Error('Invalid WAAFELSS configuration');
    if (cached?.version === cfg.version) return use(cached,'cache');
    track('markChecked');
    const controller = new AbortController(), timeout = setTimeout(()=>controller.abort(),8000);
    let data;
    try {
      const response = await fetch(cfg.url,{cache:'no-cache',signal:controller.signal});
      if (!response.ok) throw new Error(`WAAFELSS download failed (${response.status})`);
      const raw = await response.text();
      if (raw.length > 128*1024) throw new Error('WAAFELSS helper too large');
      data = engine.validateWaafelss(JSON.parse(raw),fallback);
      if (data.version !== cfg.version) throw new Error('WAAFELSS version mismatch');
    } finally { clearTimeout(timeout); }
    try { localStorage.setItem(KEY,JSON.stringify({savedAt:Date.now(),url:cfg.url,version:data.version,schemaVersion:data.schema_version,data})); } catch (_) {}
    return use(data,'remote');
  } catch (error) {
    const result = use(cached || fallback,cached ? 'stale-cache' : 'bundled');
    track('markError',error);
    return result;
  }
}
export const waafelssFields = engine.waafelssFields;
