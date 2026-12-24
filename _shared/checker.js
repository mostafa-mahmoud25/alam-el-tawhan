'use strict';
/* مصحح إجابات أتوبيس: ذكاء اصطناعي لو فيه مفتاح، وإلا قواعد + قوائم كلمات */

const E = require('./engine');
const { COUNTRIES, CITIES } = require('./content/countries');

const COUNTRY_SET = new Set(COUNTRIES.map((c) => key(c)));
const CITY_SET = new Set(CITIES.map((c) => key(c)));

function key(s) {
  return E.normAr(s).replace(/^ال/, '').replace(/\s+/g, ' ').trim();
}

/* تصحيح الأخطاء السريعة: حرف زيادة في الأول، "ال" التعريف، همزات، ة/ه */
function repair(raw, letter) {
  const n = E.normAr(raw);
  if (!n) return { value: '', ok: false, why: 'فاضي' };
  const cands = [n];
  if (n.startsWith('ال')) cands.push(n.slice(2));
  for (let i = 1; i <= 2; i++) if (n.length > i + 1) cands.push(n.slice(i));
  for (const c of cands) {
    const t = c.trim();
    if (t.length >= 2 && t.charAt(0) === letter) return { value: t, ok: true, why: '' };
  }
  return { value: n, ok: false, why: 'مش بحرف ' + letter };
}

function checkCountry(value) {
  const k = key(value);
  if (COUNTRY_SET.has(k)) return { ok: true, why: '' };
  if (CITY_SET.has(k)) return { ok: false, why: 'دي مدينة/محافظة مش دولة' };
  return { ok: true, why: '' };
}

/* فحص القواعد لكل الإجابات */
function rulesCheck(letter, answers, fields) {
  const out = [];
  for (let p = 0; p < answers.length; p++) {
    for (const f of fields) {
      const raw = String(answers[p][f] || '').trim();
      if (!raw) {
        out.push({ p, field: f, value: '', ok: false, why: 'فاضي' });
        continue;
      }
      const r = repair(raw, letter);
      let ok = r.ok;
      let why = r.why;
      let value = r.value;
      if (ok && (f === 'بلاد' || f === 'بلد')) {
        const c = checkCountry(value);
        if (!c.ok) { ok = false; why = c.why; }
      }
      out.push({ p, field: f, value, ok, why });
    }
  }
  return out;
}

/* --------- الذكاء الاصطناعي (اختياري) --------- */
function aiConfig() {
  const provider = (process.env.AI_PROVIDER || 'openai').toLowerCase();
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY || '';
  const model = process.env.AI_MODEL || (provider === 'anthropic' ? 'claude-3-5-haiku-latest' : 'gpt-4o-mini');
  return { provider, apiKey, model, enabled: !!apiKey };
}

function buildPrompt(letter, answers, fields, names) {
  const rows = [];
  for (let p = 0; p < answers.length; p++) {
    for (const f of fields) {
      const v = String(answers[p][f] || '').trim();
      if (v) rows.push(`لاعب ${p + 1} (${names[p] || ''}) | ${f} | ${v}`);
    }
  }
  return `أنت مصحح لعبة "أتوبيس كومبليت" بالعربي المصري. الحرف المطلوب: "${letter}".
الإجابات (كل سطر: اللاعب | الخانة | الإجابة):
${rows.join('\n')}

المطلوب لكل إجابة:
1) صحّح أخطاء الكتابة السريعة (حرف زيادة في الأول، همزة، تاء مربوطة، مسافات) بشرط إن الإجابة تفضل تبدأ بالحرف "${letter}" بعد التصحيح.
2) ok = هل الإجابة صحيحة؟ لازم تبدأ بالحرف "${letter}"، وتكون من نوع الخانة فعلاً:
   ولد = اسم ولد، بنت = اسم بنت، نبات = نبات أو شجرة أو فاكهة، جماد = شيء غير حي، حيوان = حيوان، بلاد = دولة فقط (مش مدينة ولا محافظة ولا عاصمة).
3) لو الإجابة غلط اكتب why بالعربي المصري في كلمتين.

رد بـ JSON فقط بالشكل:
{"results":[{"p":0,"field":"بلاد","value":"مصر","ok":true,"why":""}]}
مافيش أي كلام تاني قبل أو بعد الـ JSON.`;
}

async function callAI(cfg, prompt) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    if (cfg.provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': cfg.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: cfg.model,
          max_tokens: 1500,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) throw new Error('anthropic ' + res.status);
      const data = await res.json();
      const text = (data.content || []).map((c) => c.text || '').join('');
      return text;
    }
    const base = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
    const res = await fetch(base.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.apiKey },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error('openai ' + res.status);
    const data = await res.json();
    return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
  } finally {
    clearTimeout(timer);
  }
}

function parseAI(text) {
  if (!text) return null;
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const data = JSON.parse(m[0]);
    return Array.isArray(data.results) ? data.results : null;
  } catch (e) {
    return null;
  }
}

/* الفحص الكامل: قواعد أولاً، وبعدين الذكاء الاصطناعي لو موجود */
async function check(opts) {
  const { letter, answers, fields, names } = opts;
  const rules = rulesCheck(letter, answers, fields);
  const cfg = aiConfig();
  if (!cfg.enabled) return { results: rules, ai: false };

  try {
    const text = await callAI(cfg, buildPrompt(letter, answers, fields, names));
    const ai = parseAI(text);
    if (!ai) return { results: rules, ai: false };
    const map = new Map();
    for (const r of ai) {
      if (!r || r.p == null || !r.field) continue;
      map.set(r.p + ':' + r.field, r);
    }
    const merged = rules.map((r) => {
      const a = map.get(r.p + ':' + r.field);
      if (!a) return r;
      const value = typeof a.value === 'string' && a.value.trim() ? a.value.trim() : r.value;
      let ok = a.ok !== false;
      let why = typeof a.why === 'string' ? a.why : '';
      if (ok && !E.startsWithLetter(value, letter)) { ok = false; why = 'مش بحرف ' + letter; }
      if (ok && (r.field === 'بلاد' || r.field === 'بلد')) {
        const c = checkCountry(value);
        if (!c.ok) { ok = false; why = c.why; }
      }
      if (!value) ok = false;
      return { p: r.p, field: r.field, value, ok, why };
    });
    return { results: merged, ai: true };
  } catch (e) {
    return { results: rules, ai: false, error: e.message };
  }
}

module.exports = { check, rulesCheck, repair, checkCountry, aiConfig };
