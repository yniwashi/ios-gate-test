// Android-aligned support alerts. Personal message text stays in memory. 2026-11-28.
export function parseSupportMessage(value, now = Date.now()) {
  if (!value || value.kind !== 'alert' || typeof value.message_id !== 'string' || !value.message_id.trim() || value.message_id.length > 80 || typeof value.body !== 'string' || !value.body.trim() || value.body.length > 1000) return null;
  if (value.expires_at != null && typeof value.expires_at !== 'string') return null;
  const expires = value.expires_at == null ? null : Date.parse(value.expires_at);
  if (expires !== null && (!Number.isFinite(expires) || expires <= now)) return null;
  return { id:value.message_id, title:typeof value.title === 'string' && value.title.trim() && value.title.length <= 80 ? value.title : 'Message from Support', body:value.body, expires };
}
let dismissedId = '', running = null;
function sessionKey(session) {
  const deadline = Math.min(Number(session?.check_expires_at),Number(session?.cookie_expires_at));
  return session?.authenticated === true && session.status === 'active' && session.install_id && Number.isFinite(deadline) && deadline > Date.now()/1000 ? JSON.stringify([session.install_id,session.access_type]) : '';
}
function startupOverlayOpen() {
  return ['whatsNewOverlay','noticesOverlay','charlieOverlay','appIntroOverlay','adminPinOverlay','adminPanelOverlay','tacOverlay'].some(id=>{
    const el=document.getElementById(id);
    return el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
  }) || !!document.querySelector('dialog[open]');
}
export async function startSupportMessages(session) {
  const key=sessionKey(session), id=session?.support_message_id || session?.support_message?.message_id;
  if (!key || !id || id === dismissedId || running) return;
  let controller=new AbortController(), dialog=null, observer=null, timer=null, timeout=null, stopped=false, message=null;
  const task={stop}; running=task;
  function stop() {
    if (stopped) return;
    stopped=true; controller.abort(); clearTimeout(timeout); clearTimeout(timer); observer?.disconnect();
    if (dialog?.open) dialog.close(); dialog?.remove();
    window.removeEventListener('ambulance-profile-invalidated',stop);
    document.removeEventListener('visibilitychange',showWhenReady);
    if (running === task) running=null;
  }
  window.addEventListener('ambulance-profile-invalidated',stop);
  function showWhenReady() {
    if (stopped || !message || dialog || document.visibilityState === 'hidden' || startupOverlayOpen()) return;
    if (!sessionKey(session) || (message.expires !== null && message.expires <= Date.now())) { stop(); return; }
    dialog=document.createElement('dialog');dialog.className='ios-support-dialog';dialog.setAttribute('aria-labelledby','iosSupportTitle');dialog.setAttribute('aria-describedby','iosSupportBody');
    dialog.innerHTML=`<style>
      .ios-support-dialog{box-sizing:border-box;position:fixed;inset:0;width:100%;max-width:none;height:100dvh;max-height:none;overflow:auto;margin:0;padding:0;border:0;border-radius:0;background:var(--bg,#f2f5f9);color:var(--text,#0c1230)}
      .ios-support-dialog[open]{display:flex;flex-direction:column}.ios-support-dialog::backdrop{background:var(--bg,#f2f5f9)}.ios-support-card{box-sizing:border-box;width:min(100%,560px);margin:auto;flex-shrink:0;--support-header:color-mix(in srgb,var(--surface,#fff) 45%,#d99519);--support-button:color-mix(in srgb,var(--support-header) 72%,#422006);border:1px solid var(--border,#e1e7f0);border-radius:16px;overflow:hidden;background:var(--surface,#fff);box-shadow:0 8px 28px #0001}
      .ios-support-title{display:flex;align-items:center;gap:12px;margin:0;padding:20px;background:var(--support-header);color:var(--text,#0c1230);font:700 22px/1.3 system-ui;overflow-wrap:anywhere}
      .ios-support-title img{flex:none;width:28px;height:28px}.ios-support-body{margin:16px;padding:14px;border:1px solid var(--border,#e1e7f0);border-radius:10px;background:var(--support-body-bg,var(--surface-2,#f1f5fb));color:var(--support-body-text,var(--text,#0c1230));font:16px/1.5 system-ui;white-space:pre-wrap;overflow-wrap:anywhere}
      .ios-support-ok{box-sizing:border-box;display:block;width:calc(100% - 32px);min-height:48px;margin:0 16px 16px;padding:12px;border:0;border-radius:10px;background:var(--support-button);color:#fff;font:700 16px system-ui;cursor:pointer}
      .ios-support-card{--dark-support-header:#f5cf58;--dark-support-button:#e5b934}
      :root[data-theme="dark"] .ios-support-card{--support-header:var(--dark-support-header);--support-button:var(--dark-support-button);--support-heading:#241b08;--support-body-bg:#fff3c4;--support-body-text:#000;--support-action-text:#241b08;--support-action-border:#f5cf58;--support-icon-filter:brightness(0)}
      @media(prefers-color-scheme:dark){
        :root[data-theme="auto"] .ios-support-card,:root:not([data-theme]) .ios-support-card{--support-header:var(--dark-support-header);--support-button:var(--dark-support-button);--support-heading:#241b08;--support-body-bg:#fff3c4;--support-body-text:#000;--support-action-text:#241b08;--support-action-border:#f5cf58;--support-icon-filter:brightness(0)}
      }
      .ios-support-title{color:var(--support-heading,var(--text,#0c1230))}
      .ios-support-title img{filter:var(--support-icon-filter,none)}
      .ios-support-ok{border:1px solid var(--support-action-border,transparent);color:var(--support-action-text,#fff)}
      .ios-support-app-header{box-sizing:border-box;display:flex;align-items:center;gap:10px;flex:none;width:100%;padding:calc(env(safe-area-inset-top) + 8px) max(18px,env(safe-area-inset-right)) 12px max(18px,env(safe-area-inset-left));background:var(--header-bg,#0575da);color:#fff}
      .ios-support-app-header img{box-sizing:content-box;width:44px;height:44px;object-fit:contain;border-radius:50%;padding:3px;background:#fff;transform:scaleX(-1)}
      .ios-support-app-header strong{font-family:"Baloo Thambi 2",system-ui,sans-serif;font-size:32px;line-height:1.2}
      .ios-support-main{box-sizing:border-box;display:flex;flex:1 0 auto;width:100%;padding:24px max(16px,env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 24px) max(16px,env(safe-area-inset-left))}
    </style><header class="ios-support-app-header"><img src="${new URL('./images/logo.png',import.meta.url).href}" alt=""><strong>Ambulance</strong></header><div class="ios-support-main"><section class="ios-support-card"><h2 class="ios-support-title" id="iosSupportTitle"><img src="${new URL('./images/lucide-triangle-alert.svg',import.meta.url).href}" alt="" aria-hidden="true"><span></span></h2><p class="ios-support-body" id="iosSupportBody"></p><button class="ios-support-ok" type="button">OK</button></section></div>`;
    dialog.querySelector('h2 span').textContent=message.title;
    dialog.querySelector('p').textContent=message.body;
    dialog.addEventListener('cancel',event=>event.preventDefault());
    dialog.querySelector('button').addEventListener('click',()=>{
      const messageId=message.id;
      dismissedId=messageId;
      stop();
      // Android closes locally on OK; a failed acknowledgment can return next launch.
      fetch('/gate/support-message-ack',{method:'POST',credentials:'include',cache:'no-store',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({message_id:messageId})}).catch(()=>{});
    });
    document.body.append(dialog);dialog.showModal();
  }
  try {
    timeout=setTimeout(()=>controller.abort(),8000);
    const response=await fetch('/gate/support-message',{credentials:'include',cache:'no-store',headers:{Accept:'application/json'},signal:controller.signal});
    if (stopped || !response.ok) { stop(); return; }
    const data=await response.json();
    clearTimeout(timeout);
    if (stopped || key !== sessionKey(await window.__AMBULANCE_GET_GATE_SESSION?.())) { stop(); return; }
    message=data?.ok === true ? parseSupportMessage(data.support_message) : null;
    if (!message || message.id !== id || message.id === dismissedId) { stop(); return; }
    const deadline=Math.min(Number(session.check_expires_at)*1000,Number(session.cookie_expires_at)*1000,message.expires ?? Infinity);
    // Check the exact deadline on each wake, avoiding the browser timer upper bound.
    function expire() { if (Date.now() >= deadline) stop(); else timer=setTimeout(expire,Math.min(deadline-Date.now(),2147483647)); }
    expire();
    if (stopped) return;
    observer=new MutationObserver(showWhenReady);observer.observe(document.body,{attributes:true,childList:true,subtree:true,attributeFilter:['hidden','class','style','open']});
    document.addEventListener('visibilitychange',showWhenReady);
    showWhenReady();
  } catch (_) { stop(); }
}
