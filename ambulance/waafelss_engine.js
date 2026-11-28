// Shared WAAFELSS calculation and validation, 2026-11-28.
const finite = n => typeof n === 'number' && Number.isFinite(n);
const requireRule = (ok, message) => { if (!ok) throw new Error(message); };
export function validateWaafelss(data, fallback) {
  requireRule(data?.helper_type === 'waafelss' && data.status === 'active' && data.schema_version === fallback.schema_version && typeof data.version === 'string' && data.version.trim(), 'Invalid WAAFELSS metadata');
  // Require every supported field and numeric parameter. Unknown clinical rule types are rejected.
  function shape(value, model, path = '') {
    if (Array.isArray(model)) {
      requireRule(Array.isArray(value) && value.length === model.length, `Invalid ${path}`);
      model.forEach((item, i) => shape(value[i], item, `${path}.${i}`));
    } else if (model && typeof model === 'object') {
      requireRule(value && typeof value === 'object' && !Array.isArray(value), `Invalid ${path}`);
      for (const key of Object.keys(model)) shape(value[key], model[key], `${path}.${key}`);
    } else if (typeof model === 'number') requireRule(finite(value) && value >= 0, `Invalid number ${path}`);
    else requireRule(typeof value === typeof model && (typeof value !== 'string' || value.trim()), `Invalid ${path}`);
  }
  shape(data, fallback);
  for (const id of Object.keys(fallback.profiles)) {
    const p = data.profiles[id], expected = fallback.profiles[id];
    requireRule(p.scope === expected.scope && p.age_unit === expected.age_unit && p.min_age === expected.min_age && p.max_age === expected.max_age, 'Unsupported age profile');
  }
  for (const view of ['waafelss','cpr','pediatrics']) {
    requireRule(JSON.stringify(data[view].inputs) === JSON.stringify(fallback[view].inputs), 'Unsupported inputs');
    const fields = data[view].fields;
    requireRule(new Set(fields).size === fields.length && fields.every(id => fallback[view].fields.includes(id)), 'Invalid result fields');
  }
  const r = data.rules;
  for (const id of ['adrenaline','amiodarone','fluids','dextrose_10']) {
    const d = r[id].dose_rule;
    requireRule(d.type === 'weight_based_single' && d.unit === fallback.rules[id].dose_rule.unit && d.factor > 0 && (d.max === undefined || finite(d.max) && d.max > 0), 'Invalid dose rule');
    if (id === 'adrenaline' || id === 'amiodarone') requireRule(r[id].concentration_mg_per_ml > 0, 'Invalid concentration');
  }
  requireRule(r.dextrose_10.indication === 'cardiac_arrest_rosc', 'Invalid indication');
  requireRule(r.energy.max_joules > 0 && ['AP','CCP'].every(s => r.energy.joules_per_kg[s].every(n => n > 0)), 'Invalid energy');
  requireRule(r.ett.age_divisor > 0 && r.ett.depth_age_divisor > 0 && r.ett.round_to_mm > 0, 'Invalid airway rule');
  requireRule(r.sga.match === 'all', 'Unsupported SGA matching');
  for (const b of r.sga.bands) {
    requireRule(!!b.size !== !!b.note && (b.min_weight_kg ?? 0) <= (b.max_weight_kg ?? Infinity) && (b.above_weight_kg ?? -1) < (b.below_weight_kg ?? Infinity), 'Invalid SGA band');
    for (const k of ['min_weight_kg','max_weight_kg','above_weight_kg','below_weight_kg']) if (k in b) requireRule(finite(b[k]) && b[k] >= 0, 'Invalid SGA boundary');
  }
  requireRule(r.weight.years[0].max_age_years < data.profiles.ap_years.max_age && r.weight.years.every(b=>b.kg_per_year>0) && r.weight.months.kg_per_month>0, 'Invalid weight rule');
  return data;
}
export function calculateWaafelss(helper, profileId, age, measuredWeight = null) {
  const p = helper.profiles[profileId], r = helper.rules;
  requireRule(p && (age === null || finite(age) && Number.isInteger(age) && age >= p.min_age && age <= p.max_age), 'Check age');
  requireRule(measuredWeight === null || finite(measuredWeight) && measuredWeight > 0, 'Check weight');
  requireRule(age !== null || measuredWeight !== null, 'Enter age or weight');
  const years = age === null ? null : p.age_unit === 'months' ? age / 12 : age;
  const band = p.age_unit === 'months' ? r.weight.months : r.weight.years.find(b => age <= (b.max_age_years ?? Infinity));
  const weight = measuredWeight ?? age * (band.kg_per_month ?? band.kg_per_year) + band.offset_kg;
  requireRule(finite(weight) && weight > 0, 'Check weight');
  const dose = id => Math.min(weight * r[id].dose_rule.factor, r[id].dose_rule.max ?? Infinity);
  const sizes = r.sga.bands.filter(b => weight >= (b.min_weight_kg ?? -Infinity) && weight <= (b.max_weight_kg ?? Infinity) && weight < (b.below_weight_kg ?? Infinity) && weight > (b.above_weight_kg ?? -Infinity));
  const labels = sizes.filter(b=>b.size).map(b=>`Size ${b.size}`);
  const e = r.ett;
  const round = n => Math.round(n/e.round_to_mm)*e.round_to_mm;
  return { age, ageUnit:p.age_unit, weight, adrenalineMg:dose('adrenaline'), adrenalineMl:dose('adrenaline')/r.adrenaline.concentration_mg_per_ml,
    amiodaroneMg:dose('amiodarone'), amiodaroneMl:dose('amiodarone')/r.amiodarone.concentration_mg_per_ml, fluids:dose('fluids'), dextrose:dose('dextrose_10'),
    energy:r.energy.joules_per_kg[p.scope].map(n=>Math.min(n*weight,r.energy.max_joules)), energyPerKg:r.energy.joules_per_kg[p.scope],
    sbp:years === null ? null : Math.round(years*r.systolic_bp.mmhg_per_year+r.systolic_bp.offset_mmhg),
    sga:labels.length ? labels.join(r.sga.size_separator) : sizes[0]?.note || 'Unavailable',
    ett:years === null ? {message:e.missing_age} : years < e.min_age_years ? {message:e.below_minimum} : {uncuffed:round(years/e.age_divisor+e.uncuffed_offset_mm), cuffed:round(years/e.age_divisor+e.cuffed_offset_mm), depth:years/e.depth_age_divisor+e.depth_offset_cm} };
}
export function waafelssFields(helper, view, profile, age, weight = null) {
  const x = calculateWaafelss(helper, profile, age, weight), r = helper.rules;
  const n = value => Number(value.toFixed(3)).toString();
  const fields = {
    age:['Age', age === null ? 'Age required' : `${age} ${x.ageUnit}`], weight:['Weight',`${n(x.weight)} kg`],
    adrenaline:['Adrenaline',`${n(x.adrenalineMg)} mg (${n(x.adrenalineMl)} mL)`,`Concentration: ${n(r.adrenaline.concentration_mg_per_ml)} mg/mL`],
    amiodarone:['Amiodarone',`${n(x.amiodaroneMg)} mg (${n(x.amiodaroneMl)} mL)`,`Concentration: ${n(r.amiodarone.concentration_mg_per_ml)} mg/mL`],
    fluids:['Fluids',`${n(x.fluids)} mL`,r.fluids.note], sga:['SGA',x.sga],
    ett:['ETT',x.ett.message || `Uncuffed ${n(x.ett.uncuffed)} mm\nCuffed ${n(x.ett.cuffed)} mm`,x.ett.depth === undefined ? '' : `Depth: ${n(x.ett.depth)} cm`],
    energy:['Energy',x.energy.map(j=>`${n(j)} J`).join(' → '),x.energyPerKg.map(j=>`${n(j)} J/kg`).join(' → ')],
    systolic_bp:['Systolic BP',x.sbp === null ? r.systolic_bp.missing_age : `${x.sbp} mmHg`],
    dextrose_10:['Dextrose 10%',`${n(x.dextrose)} mL`,`${n(r.dextrose_10.dose_rule.factor)} mL/kg (max ${n(r.dextrose_10.dose_rule.max)} mL)`]
  };
  return helper[view].fields.map(id=>({id,label:fields[id][0],value:fields[id][1],note:fields[id][2] || ''}));
}
