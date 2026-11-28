// Qatar-only WhatsApp membership flow. Personal values remain in memory. 2026-11-28.
const { getRegistrationProfile, clearRegistrationProfile } = await import(`./registration_profile.js?ver=${encodeURIComponent(window.__AMBULANCE_ASSET_VERSION || 'current')}`);
const INVITE = 'https://chat.whatsapp.com/IKon39LoXPoFsBvqPKn4tl?mode=gi_t';
export function normalizeQatarPhone(value) {
  const text = String(value ?? '').trim();
  if (!/^[+0-9 ()-]+$/.test(text)) return '';
  const digits = text.replace(/\D/g,'');
  const local = digits.length === 8 ? digits : digits.length === 11 && digits.startsWith('974') ? digits.slice(3) : digits.length === 13 && digits.startsWith('00974') ? digits.slice(5) : '';
  return local.length === 8 ? '+974'+local : '';
}
let active = false;
export async function openWhatsAppGroup() {
  if (active) return;
  active = true;
  const previous = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'wa-group-dialog';
  dialog.setAttribute('aria-labelledby','waGroupTitle');
  dialog.innerHTML = `<style>
    .wa-group-dialog{box-sizing:border-box;width:min(92vw,480px);max-height:85dvh;overflow:auto;padding:20px;border:1px solid #DCE4EF;border-radius:18px;background:#fff;color:#0F172A;box-shadow:0 16px 48px #0005;color-scheme:light}
    .wa-group-dialog::backdrop{background:#0008}.wa-group-dialog h2{font-size:22px;margin:0 0 12px}.wa-group-dialog p{color:#374151;font-size:15px;line-height:1.5}
    .wa-group-dialog label{display:block;font-weight:700;margin-bottom:8px}.wa-group-number{box-sizing:border-box;display:flex;gap:10px;align-items:center;min-height:52px;padding:4px 12px;border:1.5px solid #93C5FD;border-radius:14px;background:#fff}
    .wa-group-number strong{color:#0D63B2;padding-right:10px;border-right:1px solid #BFDBFE}.wa-group-number input{box-sizing:border-box;min-width:0;width:100%;font:inherit;font-size:16px;background:transparent;color:#0F172A;border:0;outline-offset:4px}.wa-group-number input::placeholder{color:#64748B}
    .wa-group-dialog button{display:block;box-sizing:border-box;width:100%;min-height:48px;padding:12px;margin-top:12px;border:0;border-radius:14px;background:#0062CC;color:#fff;font:700 16px system-ui;cursor:pointer}
    .wa-group-dialog button:active{background:#0050B8}.wa-group-dialog button:disabled{background:#8CBCEB}.wa-group-dialog .wa-group-cancel{margin-top:8px}.wa-group-dialog .wa-group-error{color:#991B1B;font-weight:700}
  </style><h2 id="waGroupTitle">Join WhatsApp Group</h2>
  <p class="wa-group-status" role="status">Checking your saved phone number…</p>
  <form hidden novalidate><p>You don’t have a Qatar phone number saved in the app. To join the group, enter the Qatar number you use on WhatsApp. The group admin will only approve your join request if your WhatsApp number matches the number you save here.</p>
    <label for="waGroupPhone">WhatsApp phone number</label><div class="wa-group-number"><strong>+974</strong><input id="waGroupPhone" type="tel" inputmode="tel" autocomplete="off" placeholder="Phone number" aria-describedby="waGroupError"></div>
    <p id="waGroupError" class="wa-group-error" role="alert" hidden></p><button class="wa-group-save" type="submit">Save and Open WhatsApp</button></form>
  <button class="wa-group-retry" type="button" hidden>Retry</button><button class="wa-group-cancel" type="button">Cancel</button>`;
  document.body.append(dialog);
  let closed = false, controller = null, saving = false, identity = '';
  const status = dialog.querySelector('.wa-group-status'), form = dialog.querySelector('form'), input = dialog.querySelector('input'), error = dialog.querySelector('.wa-group-error'), save = dialog.querySelector('.wa-group-save'), retry = dialog.querySelector('.wa-group-retry');
  function close() {
    closed = true; controller?.abort(); if (dialog.open) dialog.close(); dialog.remove(); active = false;
    window.removeEventListener('ambulance-profile-invalidated', invalidate);
    if (previous?.isConnected) previous.focus();
  }
  function invalidate() { close(); }
  window.addEventListener('ambulance-profile-invalidated',invalidate);
  function launch() { close(); window.location.assign(INVITE); }
  async function currentIdentity() {
    const session = await window.__AMBULANCE_GET_GATE_SESSION?.();
    const deadline = Math.min(Number(session?.check_expires_at),Number(session?.cookie_expires_at));
    return session?.authenticated === true && session.status === 'active' && session.install_id && Number.isFinite(deadline) && deadline > Date.now()/1000 ? JSON.stringify([session.install_id,session.access_type]) : '';
  }
  async function load() {
    retry.hidden = true; form.hidden = true; status.hidden = false; status.textContent = 'Checking your saved phone number…';
    try {
      identity = await currentIdentity(); if (!identity) throw new Error();
      const profile = await getRegistrationProfile();
      if (closed) return;
      if (identity !== await currentIdentity()) throw new Error();
      if (normalizeQatarPhone(profile.phone)) { launch(); return; }
      status.hidden = true; form.hidden = false; input.focus();
    } catch (_) {
      if (closed) return;
      status.textContent = 'Could not check your registration. Reopen the app while online, or try again.'; retry.hidden = false;
    }
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault(); if (saving) return;
    const phone = normalizeQatarPhone(input.value);
    if (!phone) { error.textContent = 'Enter a valid Qatar phone number.'; error.hidden = false; input.focus(); return; }
    saving = true; save.disabled = true; input.disabled = true; error.hidden = true; input.blur();
    controller = new AbortController(); const timeout = setTimeout(()=>controller.abort(),8000);
    try {
      if (!identity || identity !== await currentIdentity()) throw new Error();
      const response = await fetch('/gate/whatsapp-phone',{method:'POST',credentials:'include',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({phone}),signal:controller.signal});
      const result = await response.json().catch(()=>null);
      if (closed) return;
      if (response.status === 409) {
        // A concurrent edit must never be overwritten; reload the authoritative profile next time.
        clearRegistrationProfile(); form.hidden = true; status.hidden = false; status.textContent = 'Your registration changed. Press Retry to check the saved number before continuing.'; retry.hidden = false; return;
      }
      if (!response.ok || result?.ok !== true || identity !== await currentIdentity()) throw new Error();
      close(); clearRegistrationProfile(); window.location.assign(INVITE);
    } catch (_) {
      if (!closed) { error.textContent = 'Could not save your phone number. Try again or contact support.'; error.hidden = false; }
    } finally { clearTimeout(timeout); saving = false; if (!closed) { save.disabled = false; input.disabled = false; } }
  });
  dialog.querySelector('.wa-group-cancel').onclick = close;
  retry.onclick = load;
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{if(event.target===dialog) { const rect=dialog.getBoundingClientRect(); if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) close(); }});
  dialog.addEventListener('touchmove',()=>input.blur(),{passive:true});
  dialog.showModal();
  await load();
}
