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
      .ios-support-dialog{box-sizing:border-box;width:min(92vw,500px);max-height:85dvh;overflow:auto;margin:auto;padding:0;border:0;border-radius:8px;background:#fff;color:#422006;box-shadow:0 16px 48px #0006;color-scheme:light}
      .ios-support-dialog::backdrop{background:#0009}.ios-support-title{display:flex;align-items:center;gap:12px;margin:0;padding:20px;background:#FFE6A3;color:#713F12;font:700 22px/1.3 system-ui;overflow-wrap:anywhere}
      .ios-support-title img{flex:none;width:28px;height:28px}.ios-support-body{margin:16px;padding:14px;border:1px solid #F4C96B;border-radius:8px;background:#FFF4D6;color:#422006;font:16px/1.5 system-ui;white-space:pre-wrap;overflow-wrap:anywhere}
      .ios-support-ok{box-sizing:border-box;display:block;width:calc(100% - 32px);min-height:48px;margin:0 16px 16px;padding:12px;border:0;border-radius:8px;background:#92400E;color:#fff;font:700 16px system-ui;cursor:pointer}
    </style><h2 class="ios-support-title" id="iosSupportTitle"><img src="${new URL('./images/lucide-triangle-alert.svg',import.meta.url).href}" alt="" aria-hidden="true"><span></span></h2><p class="ios-support-body" id="iosSupportBody"></p><button class="ios-support-ok" type="button">OK</button>`;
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
