const DRUGS = [
  {id:'dopamine',en:'Dopamine',unit:'mcg/kg/min',factor:1.44,amountUnit:'mg',dose:40,rate:1},
  {id:'dobutamine',en:'Dobutamine',unit:'mcg/kg/min',factor:1.44,amountUnit:'mg',dose:20,rate:8},
  {id:'adrenaline',en:'Adrenaline',unit:'mcg/kg/min',factor:1.44,amountUnit:'mg',dose:1,rate:4},
  {id:'norepi',en:'Norepinephrine',unit:'mcg/kg/min',factor:1.44,amountUnit:'mg',dose:.1,rate:1},
  {id:'milrinone',en:'Milrinone',unit:'mcg/kg/min',factor:1.44,amountUnit:'mg',dose:1,rate:1},
  {id:'lasix',en:'Lasix',unit:'mg/kg/hr',factor:24,amountUnit:'mg',dose:.6,rate:1},
  {id:'fentanyl',en:'Fentanyl',unit:'mcg/kg/hr',factor:24,amountUnit:'mcg',dose:4,rate:4},
  {id:'midazolam',en:'Midazolam',unit:'mcg/kg/min',factor:1.44,amountUnit:'mg',dose:2,rate:1},
  {id:'prostin',en:'Prostin',unit:'mcg/kg/min',factor:1.44,amountUnit:'mg',dose:.1,rate:1},
  {id:'labetalol',en:'Labetalol',unit:'mg/kg/hr',factor:24,amountUnit:'mg',dose:.5,rate:1},
  {id:'actrapid',en:'Insulin',unit:'unit/kg/hr',factor:24,amountUnit:'unit',dose:.1,rate:1}
];

const defaults = {
  weight: 3.2,
  currentDrug: 'dopamine',
  insulinMethod: 1,
  drugs: Object.fromEntries(DRUGS.map(d => [d.id, {
    dose:d.dose, rate:d.rate,
    concentration:d.id==='dopamine'?200:d.id==='dobutamine'?250:d.id==='adrenaline'?1:d.id==='norepi'?4:d.id==='milrinone'?10:d.id==='lasix'?20:d.id==='fentanyl'?100:d.id==='midazolam'?5:d.id==='prostin'?0.5:d.id==='labetalol'?100:100,
    vialVolume:d.id==='dopamine'?5:d.id==='dobutamine'?20:d.id==='adrenaline'?1:d.id==='norepi'?4:d.id==='milrinone'?10:d.id==='lasix'?2:d.id==='fentanyl'?2:d.id==='midazolam'?1:d.id==='prostin'?1:d.id==='labetalol'?20:1
  }])),
  insulin:{units:50,volume:50},
  gir:{bagVolume:80,bagConcentration:3.3,sourceConcentration:50,sourceVolume:20,rate:25},
  mix:{bagVolume:86,bagConcentration:3.3,wanted:10,sourceConcentration:50,resultBagVolume:80,resultBagConcentration:3.3,addedConcentration:50,addedVolume:14},
  hts:{stock:20,target:3,bagVolume:67,ampouleVolume:10,totalVolume:100}
};

let state = structuredClone(defaults);
try {
  const saved = JSON.parse(localStorage.getItem('drug-calculator-v1'));
  if (saved) state = {...structuredClone(defaults), ...saved, drugs:{...structuredClone(defaults).drugs, ...(saved.drugs||{})}};
} catch {}

const $ = id => document.getElementById(id);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const number = value => finite(value) ? value : NaN;
const fmt = (value, digits=2) => finite(value) ? Number(value.toFixed(digits)).toLocaleString('en-US',{useGrouping:false,maximumFractionDigits:digits}) : '—';
const unit = (value, suffix, digits=2) => finite(value) ? `${fmt(value,digits)} ${suffix}` : '—';
const row = (label,value) => `<li><span>${label}</span><b>${value}</b></li>`;

function save() {
  try { localStorage.setItem('drug-calculator-v1', JSON.stringify(state)); } catch {}
}

function field(label, value, onInput, suffix='', id='', options={}) {
  const inputId = id || '';
  return `<label class="field"><span>${label}</span><div class="input-wrap">
    ${options.select ? `<select data-options="${options.select}" ${inputId ? `id="${inputId}"` : ''}>${options.values.map(v=>`<option value="${v.value}" ${v.value===value?'selected':''}>${v.label}</option>`).join('')}</select>` :
    `<input ${inputId ? `id="${inputId}"` : ''} type="number" inputmode="decimal" step="any" dir="ltr" value="${finite(value)?value:''}" data-oninput="${onInput}">${suffix?`<b>${suffix}</b>`:''}`}
  </div></label>`;
}

function renderTabs() {
  document.querySelectorAll('.tab').forEach(button => {
    const active = button.dataset.tab === state.tab;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active);
  });
  ['drugs','gir','mix'].forEach(name => {
    $(`panel-${name}`).hidden = state.tab !== name;
  });
}

function renderDrugChips() {
  $('drug-chips').innerHTML = DRUGS.map(drug =>
    `<button type="button" data-drug="${drug.id}" class="${drug.id===state.currentDrug?'active':''}" dir="ltr">${drug.en}</button>`
  ).join('');
}

function renderDrugCard() {
  const drug = DRUGS.find(d => d.id === state.currentDrug);
  const data = state.drugs[drug.id];

  if (drug.id === 'actrapid') {
    const methodButtons = `<div class="chips"><button type="button" data-method="1" class="${state.insulinMethod===1?'active':''}">طريقة 1: تخفيف</button><button type="button" data-method="2" class="${state.insulinMethod===2?'active':''}">طريقة 2: حجم 24 ساعة</button></div>`;
    if (state.insulinMethod === 1) {
      $('drug-card').innerHTML = `<h2 dir="ltr">Insulin</h2>${methodButtons}
        <p class="formula">المعدل = الجرعة × الوزن ÷ التركيز</p>
        <div class="grid">
          ${field('الجرعة',data.dose,'insulin-dose','unit/kg/hr')}
          ${field('كمية الأنسولين',state.insulin.units,'insulin-units','unit')}
          ${field('الحجم الكلي للمحلول',state.insulin.volume,'insulin-volume','cc')}
        </div>
        <div id="insulin-output" style="margin-top:14px"></div>`;
      calculateInsulin();
      return;
    }
  }

  $('drug-card').innerHTML = `<h2 dir="ltr">${drug.en}</h2>
    <p class="formula">${drug.unit.includes('min')?'الجرعة × الوزن × 60 × 24 ÷ 1000':'الجرعة × الوزن × 24'}</p>
    <div class="grid">
      ${field('الجرعة',data.dose,'drug-dose',drug.unit)}
      ${field('المعدل (Rate)',data.rate,'drug-rate','cc/hr')}
      ${field('تركيز العبوة',data.concentration,'drug-concentration',drug.amountUnit)}
      ${field('حجم العبوة',data.vialVolume,'drug-vial-volume','cc')}
    </div>
    <div id="drug-output" style="margin-top:14px"></div>`;
  calculateDrug();
}

function calculateInsulin() {
  const data = state.drugs.actrapid;
  const kg = number(state.weight);
  const concentration = state.insulin.units / state.insulin.volume;
  const dosePerHour = data.dose * kg;
  const rate = dosePerHour / concentration;
  $('insulin-output').innerHTML =
    finite(rate) && finite(concentration) && concentration > 0 && kg > 0
      ? `<div class="result"><span>المعدل (Rate)</span><strong>${fmt(rate)} <small>cc/hr</small></strong></div>
         <ul class="rows">
           ${row('التركيز',unit(concentration,'unit/cc',3))}
           ${row('الجرعة في الساعة',unit(dosePerHour,'unit/hr',3))}
           ${row('أنسولين من العبوة (100 unit/cc)',unit(state.insulin.units/100,'cc',3))}
           ${row('محلول مضاف',unit(state.insulin.volume-state.insulin.units/100,'cc',3))}
         </ul>`
      : `<p class="formula">أدخل الوزن والجرعة وكمية الأنسولين والحجم.</p>`;
}

function calculateDrug() {
  const drug = DRUGS.find(d => d.id === state.currentDrug);
  if (drug.id === 'actrapid') { calculateInsulin(); return; }
  const data = state.drugs[drug.id];
  const kg = number(state.weight);
  const total24 = data.dose * kg * drug.factor;
  const perHour = total24 / 24;
  const ampoules = total24 / data.concentration;
  const drugVolume = ampoules * data.vialVolume;
  const totalVolume = data.rate * 24;
  const fluidVolume = totalVolume - drugVolume;
  const valid = [kg,total24,drugVolume,totalVolume].every(finite) && kg > 0 && total24 > 0 && data.rate > 0;
  if (!valid) {
    $('drug-output').innerHTML = '<p class="formula">أدخل الوزن والجرعة والمعدل لعرض النتيجة.</p>';
    return;
  }

  let warning = fluidVolume < 0 ? `<div class="warning">المعدل منخفض: حجم الدواء (${fmt(drugVolume)} cc) أكبر من حجم 24 ساعة (${fmt(totalVolume)} cc).</div>` : '';
  const suggested = Math.max(.1, Math.ceil(drugVolume/24/.1-1e-9)*.1);
  const suggestedVolume = suggested * 24;
  $('drug-output').innerHTML = `${warning}
    <div class="tiles">
      <div class="tile"><small>كمية الدواء</small><strong>${fmt(drugVolume)} cc</strong></div>
      <div class="tile"><small>السوائل المضافة</small><strong>${fmt(Math.max(0,fluidVolume))} cc</strong></div>
      <div class="tile"><small>الحجم الكلي 24 ساعة</small><strong>${fmt(totalVolume)} cc</strong></div>
    </div>
    <ul class="rows">
      ${row(`الجرعة الكلية في 24 ساعة`,unit(total24,drug.amountUnit))}
      ${row('الجرعة في الساعة',unit(perHour,drug.amountUnit+'/hr',3))}
      ${row('عدد الأمبولات',unit(ampoules,'ampoule',3))}
      ${row('مدة المحلول',unit(totalVolume/data.rate,'ساعة',1))}
    </ul>
    <div class="rate-actions">
      <span class="formula" style="margin:0">المعدل المقترح:</span>
      <button type="button" class="button" data-suggested-rate="${suggested.toFixed(2)}">${fmt(suggested)} cc/hr</button>
      <span class="formula" style="margin:0">السائل المضاف ${fmt(Math.max(0,suggestedVolume-drugVolume))} cc</span>
    </div>`;
}

function renderGir() {
  const g = state.gir;
  $('gir-fields-1').innerHTML =
    field('حجم الكيس',g.bagVolume,'gir-bag-volume','cc') +
    field('تركيز الكيس',g.bagConcentration,'gir-bag-concentration','%') +
    field('التركيز المراد الأخذ منه',g.sourceConcentration,'gir-source-concentration','%') +
    field('الكمية المضافة',g.sourceVolume,'gir-source-volume','cc');
  $('gir-fields-2').innerHTML =
    field('المعدل (Rate)',g.rate,'gir-rate','cc/hr') +
    field('الوزن',state.weight,'gir-weight','kg');
  calculateGir();
}

function calculateGir() {
  const g = state.gir;
  const kg = number(state.weight);
  const finalVolume = g.bagVolume + g.sourceVolume;
  const concentration = (g.bagVolume*g.bagConcentration + g.sourceVolume*g.sourceConcentration)/finalVolume;
  $('gir-concentration').innerHTML = row('الحجم النهائي',unit(finalVolume,'cc')) + row('التركيز الناتج',unit(concentration,'%'));
  const glucosePerHour = g.rate * concentration * 10;
  const gir = finite(kg)&&kg>0 ? glucosePerHour/(60*kg) : NaN;
  $('gir-result').innerHTML = finite(gir) ? `${fmt(gir)} <small>mg/kg/min</small>` : '—';
  $('gir-result-rows').innerHTML = row('السكر في الساعة',unit(glucosePerHour,'mg/hr',1));
}

function renderMix() {
  const m = state.mix, h = state.hts;
  $('mix-fields-1').innerHTML =
    field('حجم الكيس',m.bagVolume,'mix-bag-volume','cc') +
    field('تركيز الكيس',m.bagConcentration,'mix-bag-concentration','') +
    field('التركيز المطلوب',m.wanted,'mix-wanted','') +
    field('التركيز المراد الأخذ منه',m.sourceConcentration,'mix-source-concentration','');
  $('mix-fields-2').innerHTML =
    field('حجم الكيس',m.resultBagVolume,'mix-result-bag-volume','cc') +
    field('تركيز الكيس',m.resultBagConcentration,'mix-result-bag-concentration','') +
    field('التركيز المضاف',m.addedConcentration,'mix-added-concentration','') +
    field('الكمية المضافة',m.addedVolume,'mix-added-volume','cc');
  $('hts-fields-1').innerHTML =
    field('تركيز HTS',h.stock,'hts-stock','%') +
    field('التركيز المطلوب',h.target,'hts-target','%') +
    field('حجم كيس N/S',h.bagVolume,'hts-bag-volume','cc');
  $('hts-fields-2').innerHTML =
    field('حجم الأمبولة',h.ampouleVolume,'hts-ampoule-volume','cc') +
    field('الحجم الكلي المطلوب',h.totalVolume,'hts-total-volume','cc');
  calculateMix();
}

function calculateMix() {
  const m = state.mix, h = state.hts;
  const amount = (m.wanted-m.bagConcentration)*m.bagVolume/(m.sourceConcentration-m.wanted);
  const valid = finite(amount)&&amount>=0&&m.sourceConcentration>m.wanted&&m.wanted>m.bagConcentration;
  $('mix-amount-result').innerHTML = valid ? `${fmt(amount)} <small>cc</small>` : '—';
  $('mix-amount-rows').innerHTML = valid
    ? row('الحجم النهائي',unit(m.bagVolume+amount,'cc')) + row('التركيز الناتج',unit((m.bagVolume*m.bagConcentration+amount*m.sourceConcentration)/(m.bagVolume+amount),'%',2))
    : '<li><span>التركيز المطلوب يجب أن يكون أعلى من تركيز الكيس وأقل من التركيز المضاف.</span></li>';
  const resultConcentration = (m.resultBagVolume*m.resultBagConcentration+m.addedVolume*m.addedConcentration)/(m.resultBagVolume+m.addedVolume);
  $('mix-concentration-result').innerHTML = finite(resultConcentration) ? `${fmt(resultConcentration)} <small>%</small>` : '—';

  const htsVolume = h.target*h.bagVolume/h.stock;
  const finalVolume = h.bagVolume+htsVolume;
  const actual = htsVolume*h.stock/finalVolume;
  $('hts-result').innerHTML = finite(htsVolume) ? `${fmt(htsVolume)} <small>cc</small>` : '—';
  $('hts-result-rows').innerHTML = row('الحجم النهائي',unit(finalVolume,'cc')) + row('التركيز الفعلي',unit(actual,'%',2));

  const nsWithAmpoule = h.ampouleVolume*h.bagVolume/htsVolume;
  const totalAmpouleVolume = nsWithAmpoule+h.ampouleVolume;
  const htsForTotal = h.totalVolume*h.ampouleVolume/totalAmpouleVolume;
  $('hts-ampoule-rows').innerHTML =
    row('N/S مع الأمبولة',unit(nsWithAmpoule,'cc')) +
    row('الحجم الكلي',unit(totalAmpouleVolume,'cc')) +
    row(`HTS لتحضير ${fmt(h.totalVolume,0)} cc`,unit(htsForTotal,'cc'));
}

function calculateAge() {
  const value = number(parseFloat($('age-value').value));
  const unitValue = $('age-unit').value;
  const months = unitValue==='y' ? value*12 : value;
  let weight = NaN;
  if (finite(months) && months >= 0) {
    if (months < 1) weight = 3.5;
    else if (months <= 12) weight = .5*months+4;
    else {
      const years = months/12;
      if (years <= 5) weight = 2*years+8;
      else if (years <= 12) weight = 3*years+7;
    }
  }
  state.age = {value:finite(value)?value:null,unit:unitValue};
  $('age-result').innerHTML = finite(weight)
    ? `<b>${fmt(weight,1)} kg</b><button type="button" class="use-weight" data-weight="${weight.toFixed(1)}">استخدام كوزن للمريض</button>`
    : (finite(months)&&months>144?'فوق 12 سنة: استخدم الوزن الفعلي':'—');
  save();
}

function setNumeric(key, value) {
  if (key==='patient-weight') state.weight=value;
  if (key==='drug-dose') state.drugs[state.currentDrug].dose=value;
  if (key==='drug-rate') state.drugs[state.currentDrug].rate=value;
  if (key==='drug-concentration') state.drugs[state.currentDrug].concentration=value;
  if (key==='drug-vial-volume') state.drugs[state.currentDrug].vialVolume=value;
  if (key==='insulin-dose') state.drugs.actrapid.dose=value;
  if (key==='insulin-units') state.insulin.units=value;
  if (key==='insulin-volume') state.insulin.volume=value;
  const girMap={'gir-bag-volume':'bagVolume','gir-bag-concentration':'bagConcentration','gir-source-concentration':'sourceConcentration','gir-source-volume':'sourceVolume','gir-rate':'rate'};
  if (girMap[key]) state.gir[girMap[key]]=value;
  if (key==='gir-weight') state.weight=value;
  const mixMap={'mix-bag-volume':'bagVolume','mix-bag-concentration':'bagConcentration','mix-wanted':'wanted','mix-source-concentration':'sourceConcentration','mix-result-bag-volume':'resultBagVolume','mix-result-bag-concentration':'resultBagConcentration','mix-added-concentration':'addedConcentration','mix-added-volume':'addedVolume'};
  if (mixMap[key]) state.mix[mixMap[key]]=value;
  const htsMap={'hts-stock':'stock','hts-target':'target','hts-bag-volume':'bagVolume','hts-ampoule-volume':'ampouleVolume','hts-total-volume':'totalVolume'};
  if (htsMap[key]) state.hts[htsMap[key]]=value;
  save();
  calculateDrug();
  calculateGir();
  calculateMix();
  calculateInsulin();
}

document.addEventListener('input', event => {
  if (event.target.id === 'patient-weight') setNumeric('patient-weight', event.target.value===''?NaN:parseFloat(event.target.value));
  if (event.target.dataset.oninput) setNumeric(event.target.dataset.oninput, event.target.value===''?NaN:parseFloat(event.target.value));
});

document.addEventListener('click', event => {
  const tab = event.target.closest('[data-tab]');
  if (tab) { state.tab=tab.dataset.tab; save(); renderTabs(); }
  const drug = event.target.closest('[data-drug]');
  if (drug) { state.currentDrug=drug.dataset.drug; save(); renderDrugChips(); renderDrugCard(); }
  const method = event.target.closest('[data-method]');
  if (method) { state.insulinMethod=parseInt(method.dataset.method,10); save(); renderDrugCard(); }
  const suggested = event.target.closest('[data-suggested-rate]');
  if (suggested) { state.drugs[state.currentDrug].rate=parseFloat(suggested.dataset.suggestedRate); save(); renderDrugCard(); }
  const weight = event.target.closest('[data-weight]');
  if (weight) { state.weight=parseFloat(weight.dataset.weight); $('patient-weight').value=state.weight; save(); calculateDrug(); calculateGir(); }
});

$('patient-weight').value = finite(state.weight)?state.weight:'';
$('age-value').value = state.age?.value ?? '';
$('age-unit').value = state.age?.unit || 'm';
$('age-value').addEventListener('input',calculateAge);
$('age-unit').addEventListener('change',calculateAge);

state.tab = state.tab || 'drugs';
renderTabs();
renderDrugChips();
renderDrugCard();
renderGir();
renderMix();
calculateAge();
