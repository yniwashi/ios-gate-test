// Read-only iOS Settings, 2026-11-28. Use the authenticated profile endpoint and memory cache; never export profile values.
export async function run(root) {
  const esc = value => String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  root.innerHTML = '<div class="settings-loading">Loading settings...</div>';
  const version = encodeURIComponent(window.__AMBULANCE_ASSET_VERSION || 'current');
  const profileModule = await import(`../registration_profile.js?ver=${version}`);
  let profile = null, message = '';
  try { profile = await profileModule.getRegistrationProfile(); }
  catch (error) { message = error.message; }
  if (!root.isConnected) return;
  const active = !!profile;
  const staff = profile?.access_type === 'ambulance_staff';
  const rows = profile ? [
    ['Access type',staff ? 'Ambulance Staff' : 'Other User'],
    ['Name',[profile.first_name,profile.last_name].filter(Boolean).join(' ')],
    [staff ? 'Work email' : 'Personal email',profile.email],
    ...(staff ? [['Corporation number',profile.corp_number],['Role',profile.role]] : [['Profession',profile.profession]]),
    ['Phone',profile.phone],['Device',profile.device_label]
  ] : [];
  root.innerHTML = `
    <style>
      .ios-settings{padding:16px;color:var(--text,#0c1230);max-width:760px;margin:auto}
      .ios-settings h2{font-size:20px;margin:0 0 14px}
      .ios-settings-card{background:var(--surface,#fff);border:1px solid var(--border,#dbe0ea);border-radius:16px;overflow:hidden;margin-bottom:16px;box-shadow:0 3px 12px rgba(15,23,42,.06)}
      .ios-settings-row{padding:14px 16px;border-top:1px solid var(--border,#dbe0ea)}
      .ios-settings-row:first-child{border-top:0}
      .ios-settings-row small{display:block;color:var(--muted,#616b86);font-size:13px;font-weight:700;margin-bottom:5px}
      .ios-settings-row strong{display:block;font-size:16px;overflow-wrap:anywhere;white-space:pre-line}
      .ios-settings-note{color:var(--muted,#616b86);font-size:14px;line-height:1.5}
    </style>
    <section class="ios-settings" aria-label="Settings">
      <h2>Registration details</h2>
      ${active ? `<div class="ios-settings-card">${rows.map(([label,value])=>`<div class="ios-settings-row"><small>${esc(label)}</small><strong>${esc(value || "Not provided")}</strong></div>`).join('')}</div>` : `<p class="ios-settings-note" role="status">${esc(message)}</p><button type="button" class="ios-settings-retry">Retry</button>`}
      <h2>About</h2>
      <div class="ios-settings-card"><div class="ios-settings-row"><small>App version</small><strong>${esc(window.__AMBULANCE_APP_VERSION || 'Unavailable')}</strong></div></div>
    </section>`;
  profileModule.observeProfileView(root.querySelector('.ios-settings'));
  root.querySelector('.ios-settings-retry')?.addEventListener('click',()=>run(root));
}
