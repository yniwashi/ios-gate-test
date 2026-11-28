// Read-only profile cache: memory only, loaded on demand by Settings. 2026-11-28.
let cached = null, pending = null, identity = '', revision = 0;
let activeRoot = null;
export function clearRegistrationProfile() {
  cached = null; pending = null; identity = ''; revision++;
  if (activeRoot?.isConnected) activeRoot.textContent = 'Registration details are unavailable. Reopen Settings to retry.';
  activeRoot = null;
}
window.addEventListener('ambulance-profile-invalidated', clearRegistrationProfile);
export function observeProfileView(root) { activeRoot = root; }
function sessionIdentity(session) {
  const deadline = Math.min(Number(session?.check_expires_at), Number(session?.cookie_expires_at));
  if (session?.authenticated !== true || session.status !== 'active' || !session.install_id || !Number.isFinite(deadline) || deadline <= Date.now()/1000 || !['ambulance_staff','non_ambulance_staff'].includes(session.access_type)) return '';
  return JSON.stringify([session.install_id,session.access_type]);
}
function allowProfile(p, accessType) {
  if (!p || p.access_type !== accessType) throw new Error('Profile access changed. Reopen the app to refresh your session.');
  const keys = ['access_type','first_name','last_name','email','device_label','phone',...(accessType === 'ambulance_staff' ? ['corp_number','role'] : ['profession'])];
  if (keys.some(k=>typeof p[k] !== 'string')) throw new Error('Registration details are unavailable.');
  return Object.fromEntries(keys.map(k=>[k,p[k]]));
}
export async function getRegistrationProfile() {
  let session;
  try { session = await window.__AMBULANCE_GET_GATE_SESSION?.(); }
  catch (_) { clearRegistrationProfile(); throw new Error("Registration details are unavailable. Reopen the app while online."); }
  const key = sessionIdentity(session);
  if (!key) { clearRegistrationProfile(); throw new Error('Reopen the app while online to refresh your session.'); }
  if (identity !== key) { clearRegistrationProfile(); identity = key; }
  if (cached) return cached;
  if (pending) return pending;
  const generation = revision;
  const task = (async()=>{
    const controller = new AbortController(), timeout = setTimeout(()=>controller.abort(),8000);
    try {
      const response = await fetch('/gate/profile',{method:'GET',credentials:'include',cache:'no-store',headers:{Accept:'application/json'},signal:controller.signal});
      if (!response.ok) throw new Error('Registration details could not be loaded. Please try again.');
      const body = await response.json();
      if (body?.ok !== true) throw new Error('Registration details could not be loaded.');
      const current = await window.__AMBULANCE_GET_GATE_SESSION?.();
      if (generation !== revision || key !== sessionIdentity(current)) throw new Error('Session changed. Reopen Settings.');
      const profile = allowProfile(body.profile,current.access_type);
      cached = profile;
      return profile;
    } catch (error) {
      if (generation === revision) cached = null;
      // Never surface response bodies, profile values, or internal addresses in error text.
      throw new Error(error.name === 'AbortError' ? 'The request timed out. Please try again.' : 'Registration details could not be loaded. Reopen Settings to retry.');
    } finally { clearTimeout(timeout); }
  })();
  pending = task;
  try { return await task; } finally { if (pending === task) pending = null; }
}
