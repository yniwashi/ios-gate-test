// CHANGELOG (2026-11-28): Use shared WAAFELSS helper, calculator, and ordered results.
// tools/waafels.js
// CHANGELOG (2026-09-25):
// - Align WAAFELSS CCP energy and Dextrose 10% with the approved CPG v2.6 web update.
// - Show the CPG v2.6 fluid bolus amount with its three-dose note below.
// - Show decompression catheter color, length, and additional guidance as a note.
// - Show the CPG v2.6 J/kg sequence below the patient-specific energy values.
// - Align result values in one column and enlarge the AP/CCP controls.
// - Give Months/Years and AP/CCP controls distinct inactive colors.
//
export async function run(mountEl) {
  const version = encodeURIComponent(window.__AMBULANCE_ASSET_VERSION || 'current');
  const { getWaafelssHelper, waafelssFields } = await import(`../waafelss_data.js?ver=${version}`);
  const helper = await getWaafelssHelper();
  mountEl.innerHTML = `
    <style>
      /* ========= WAAFELLS (scoped) ========= */
      .waaf-wrap{ padding:12px }
      .waaf-card{
        background:var(--waaf-bg, var(--surface,#ffffff));
        border:1px solid var(--waaf-bd, var(--border,#e7ecf3));
        border-radius:14px; padding:14px;
        box-shadow:0 8px 18px rgba(0,0,0,.12);
      }
      .waaf-head{
        display:flex; align-items:center; justify-content:space-between; gap:10px;
        margin-bottom:10px;
      }
      .waaf-title{ margin:0; font-weight:900; font-size:16px; color:var(--text,#0c1230) }

      .waaf-pill{
        display:none;
        padding:6px 10px; border-radius:999px; font-weight:800;
        background:#ffd2e1; color:#6c1130; border:1px solid rgba(0,0,0,.08);
      }

      .waaf-strip{ height:6px; border-radius:6px; margin:-4px 0 12px 0;
        background:linear-gradient(90deg,#fa3473,#ff6ea9);
      }

      /* LANDMARK F — align columns bottoms so input aligns with chips */
      .waaf-row{ display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end; }
      .waaf-col{ flex:1 1 260px; min-width:240px; display:flex; flex-direction:column; justify-content:flex-end; }
      .waaf-field{ margin-bottom:10px }

      .waaf-label, .waaf-actions-title{
        margin:0 0 6px 2px; font-weight:900; font-size:12px; color:#6e7b91;
        text-transform:uppercase; letter-spacing:.12em;
      }
      .waaf-input-wrap{ position:relative }
     /* LANDMARK H — make input width obey its box and align flush */
.waaf-input{
  width:100%;
  box-sizing:border-box;         /* <-- add this */
  -webkit-appearance:none;       /* iOS tidy */
  display:block;                 /* avoids inline quirks */

  font-size:18px; font-weight:800; color:var(--text,#0c1230);
  background:var(--surface,#f3f6fb); border:1px solid var(--border,#dbe0ea);
  border-radius:12px; padding:12px 14px; outline:none;
}

      /* LANDMARK G — inline hint for validation (caps) */
      .waaf-hint{
        display:none; margin-top:6px; font-size:12px; font-weight:800;
        padding:8px 10px; border-radius:10px;
        background:#fff4f6; color:#8a1736; border:1px solid #ffd1dc;
      }
      :root[data-theme="dark"] .waaf-hint{
        background:#3a1e2a; color:#ffd7e2; border-color:#6b2a42;
      }

      .waaf-radio{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; margin-top:8px; }
      .waaf-chip{
        box-sizing:border-box; width:100%; min-width:0; min-height:48px;
        border-radius:999px; border:1px solid #cbd5e1;
        background:#e9edf3; color:#5b6473;
        padding:12px 16px; font-weight:900; font-size:14px; cursor:pointer;
      }
      .waaf-chip[data-active="true"]{
        background:#ffe3ed; border-color:#ff8bb5; color:#6c1130;
      }

      .waaf-actions-wrap{ margin-top:12px }
      .waaf-actions{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)) auto; gap:10px; }

      /* AP/CCP toggle look */
      .waaf-btn{
        border:none; border-radius:12px; padding:10px 14px; font-weight:900; cursor:pointer;
        box-shadow:0 6px 14px rgba(0,0,0,.12); transition:filter .15s ease;
      }
      .waaf-btn.push-right{ margin-left:auto }
      .waaf-btn:hover{ filter:brightness(1.02) }
      .waaf-btn.mode{ color:var(--text,#0c1230); background:var(--surface,#f3f6fb); border:1px solid var(--border,#dbe0ea); }
      .waaf-btn.mode:not(.push-right){ min-height:54px; font-size:17px; }
      .waaf-btn.mode:not(.push-right):not([data-active="true"]){ background:#e9edf3; border-color:#cbd5e1; color:#5b6473; }
      .waaf-btn.mode[data-active="true"]{ color:#fff; background:linear-gradient(180deg,#ff4f8d,#fa3473); border:none; }

      .waaf-results{ display:flex; flex-direction:column; gap:8px; margin-top:12px; }
      .waaf-rowitem{
        background:var(--surface,#f6f8fd); border:1px solid var(--border,#e7ecf3);
        border-radius:12px; padding:10px 12px; display:grid; grid-template-columns:clamp(110px,36%,150px) minmax(0,1fr); align-items:start; gap:8px;
      }
      .waaf-k{ font-size:12px; font-weight:800; color:#6e7b91; min-width:0 }
      .waaf-v{ min-width:0; font-size:16px; font-weight:900; color:var(--text,#0c1230); word-break:break-word }
      .waaf-result-note{ display:block; margin-top:3px; font-size:12px; font-weight:700; color:var(--muted,#6e7b91); white-space:pre-line }
      .waaf-result-note:empty{ display:none }

      /* Dark tweaks */
      :root[data-theme="dark"] .waaf-card{ --waaf-bg:#151921; --waaf-bd:#232a37; }
      :root[data-theme="dark"] .waaf-input{ background:#12151c; border-color:#232a37; color:#eef2ff; }
      :root[data-theme="dark"] .waaf-chip{ background:#27303d; border-color:#465263; color:#c3ccd8; }
      :root[data-theme="dark"] .waaf-chip[data-active="true"]{ background:#4c1329; border-color:#8b2146; color:#ffd7e6; }
      :root[data-theme="dark"] .waaf-rowitem{ background:#12151c; border-color:#232a37; }
      :root[data-theme="dark"] .waaf-btn.mode{ background:#12151c; border:1px solid #232a37; color:#eef2ff; }
      :root[data-theme="dark"] .waaf-btn.mode:not(.push-right):not([data-active="true"]){ background:#27303d; border-color:#465263; color:#c3ccd8; }
      :root[data-theme="dark"] .waaf-btn.mode[data-active="true"]{ color:#fff; background:linear-gradient(180deg,#ff4f8d,#fa3473); border:none; }
    </style>

    <div class="waaf-wrap">
      <div class="waaf-card">
        <div class="waaf-head">
          <h3 class="waaf-title">WAAFELLS</h3>
          <div id="waafModePill" class="waaf-pill"></div>
        </div>

        <div class="waaf-strip"></div>

        <div class="waaf-row">
          <div class="waaf-col">
            <div class="waaf-field">
              <div class="waaf-label">Age</div>
              <div class="waaf-input-wrap">
                <input id="ageInput" class="waaf-input" inputmode="numeric" placeholder="e.g., 8">
              </div>
              <!-- LANDMARK G — inline validation hint -->
              <div id="waafHint" class="waaf-hint"></div>
            </div>
          </div>

          <div class="waaf-col">
            <div class="waaf-label">Age Group</div>
            <div class="waaf-radio" id="ageGroup">
              <button class="waaf-chip" data-val="Months" data-active="true">Months</button>
              <button class="waaf-chip" data-val="Years">Years</button>
            </div>
          </div>
        </div>

        <div class="waaf-actions-wrap">
          <div class="waaf-actions-title">Calculate WAAFELLS for</div>
          <div class="waaf-actions">
            <button id="btnAP"  class="waaf-btn mode" data-active="false">AP</button>
            <button id="btnCCP" class="waaf-btn mode" data-active="false">CCP</button>
            <button id="btnClear" class="waaf-btn mode push-right" data-active="false">Clear</button>
          </div>
        </div>

        <div class="waaf-results" id="waafResults"></div>
      </div>
    </div>
  `;

  /* ====== Helpers ====== */
  const $ = sel => mountEl.querySelector(sel);
  const $$ = sel => [...mountEl.querySelectorAll(sel)];

  const ageInput    = $('#ageInput');
  const ageChipWrap = $('#ageGroup');
  const modePill    = $('#waafModePill');
  const hint        = $('#waafHint');
  const btnAP       = $('#btnAP');
  const btnCCP      = $('#btnCCP');

  const results = $('#waafResults');
  const esc = value => String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function renderFields(fields) {
    results.innerHTML = fields.map(f=>`<div class="waaf-rowitem"><div class="waaf-k">${esc(f.label)}</div><div class="waaf-v" style="white-space:pre-line">${esc(f.value)}${f.note?`<small class="waaf-result-note">${esc(f.note)}</small>`:''}</div></div>`).join('');
  }

  let currentMode = null; // 'AP' | 'CCP' | null

  function activeAgeGroup(){
    const btn = ageChipWrap.querySelector('[data-active="true"]');
    return btn ? btn.dataset.val : 'Months';
  }
  function setAgeGroup(val){
    $$('.waaf-chip').forEach(b => b.dataset.active = (b.dataset.val === val));
  }

  /* LANDMARK G — validation + inline hint */
  function showHint(msg){
    hint.textContent = msg || '';
    hint.style.display = msg ? 'block' : 'none';
  }
  function clearOutputsKeepMode(){
    renderFields(helper.waafelss.fields.map(id=>({label:({age:'Age',weight:'Weight',adrenaline:'Adrenaline',amiodarone:'Amiodarone',fluids:'Fluids',sga:'SGA',ett:'ETT',energy:'Energy',systolic_bp:'Systolic BP',dextrose_10:'Dextrose 10%'})[id],value:'—'})));
  }
  function validateAge(){
    const grp = activeAgeGroup();
    const raw = (ageInput.value||'').trim();
    const age = Number(raw);
    if (!raw || !Number.isInteger(age) || age < 0){
      showHint('');
      clearOutputsKeepMode();
      return { ok:false, age:null, grp };
    }
    if (grp === 'Months' && age > 12){
      showHint('Age over 12 months. Switch Age Group to Years.');
      clearOutputsKeepMode();
      return { ok:false, age, grp };
    }
    if (grp === 'Years' && age > 14){
      showHint('Pediatric guideline cap is 14 years. For 15+ use adult references.');
      clearOutputsKeepMode();
      return { ok:false, age, grp };
    }
    showHint('');
    return { ok:true, age, grp };
  }

  function clearAll(){
    clearOutputsKeepMode();
    modePill.textContent = '';
    modePill.style.display = 'none';
    ageInput.value = '';
    currentMode = null;
    btnAP.dataset.active  = 'false';
    btnCCP.dataset.active = 'false';
    showHint('');
  }

  // ===== Core calc
  function calc(mode){  // mode: 'AP' | 'CCP'
    const v = validateAge();
    if (!v.ok){ return; }
    const { age, grp } = v;

    // ensure mode pill & button highlight
    currentMode = mode;
    btnAP.dataset.active  = (mode === 'AP')  ? 'true' : 'false';
    btnCCP.dataset.active = (mode === 'CCP') ? 'true' : 'false';
    modePill.textContent = mode;
    modePill.style.display = 'inline-block';

    try {
      renderFields(waafelssFields(helper,'waafelss',`${mode.toLowerCase()}_${grp.toLowerCase()}`,age));
    } catch (error) { clearOutputsKeepMode(); showHint(error.message); }
  }

  /* ===== Wiring ===== */

  function setMode(mode){
    currentMode = mode;
    btnAP.dataset.active  = (mode === 'AP')  ? 'true' : 'false';
    btnCCP.dataset.active = (mode === 'CCP') ? 'true' : 'false';
    modePill.textContent = mode;
    modePill.style.display = 'inline-block';
    // Only calc when within caps
    if (validateAge().ok) calc(mode);
  }

  $$('.waaf-chip').forEach(ch => ch.addEventListener('click', () => {
    setAgeGroup(ch.dataset.val);
    // Re-validate and calc if a mode is selected
    if (currentMode && validateAge().ok) calc(currentMode);
  }));

  btnAP.addEventListener('click',  () => setMode('AP'));
  btnCCP.addEventListener('click', () => setMode('CCP'));

  // Live validate & calc while typing
  ageInput.addEventListener('input', () => {
    const v = validateAge();
    if (currentMode && v.ok) calc(currentMode);
  });

  $('#btnClear').addEventListener('click', () => clearAll());

  clearAll();
}
