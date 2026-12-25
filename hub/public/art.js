'use strict';
/* عالم التوهان — مكتبة الرسم: شعار مرسوم، علامات، زهر، قطع، وشرر.
   كل حاجة SVG مكتوب بإيد ومتحرك بالكود — مفيش صور ولا فيديو. */
window.ART = (function () {
  let uid = 0;
  const nid = (p) => p + '-' + (++uid);

  /* ------------------------- أدوات مسار ------------------------- */
  function cubic(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      out.push({
        x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
        y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
        t,
      });
    }
    return out;
  }

  /* جسم متعرج سمكه بيتغير (تعبان): بنمشي على المسار ونطلع الحدين */
  function taper(pts, wFn) {
    const left = [];
    const right = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      const w = wFn(pts[i].t);
      left.push([pts[i].x - dy * w, pts[i].y + dx * w]);
      right.push([pts[i].x + dy * w, pts[i].y - dx * w]);
    }
    const f = (v) => Math.round(v * 100) / 100;
    let d = 'M' + f(left[0][0]) + ' ' + f(left[0][1]);
    for (let i = 1; i < left.length; i++) d += ' L' + f(left[i][0]) + ' ' + f(left[i][1]);
    for (let i = right.length - 1; i >= 0; i--) d += ' L' + f(right[i][0]) + ' ' + f(right[i][1]);
    return d + ' Z';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  /* ------------------------- الشعار ------------------------- */
  /* شعار عالم التوهان: سيرك مخطوط + سلم خشب + تعبان متعرج + إكس وأو بالفرشاة */
  function mark(opts) {
    const o = opts || {};
    const id = nid('mk');
    const cls = 'art-mark' + (o.intro ? ' art-intro-mark' : '') + (o.cls ? ' ' + o.cls : '');
    const snake = cubic(
      { x: 101, y: 53 }, { x: 108, y: 68 }, { x: 92, y: 74 }, { x: 93, y: 88 }, 20
    ).concat(cubic(
      { x: 93, y: 88 }, { x: 94, y: 101 }, { x: 84, y: 101 }, { x: 80, y: 108 }, 14
    ).slice(1));
    const body = taper(snake, (t) => 4.6 - 3.0 * t + Math.sin(t * 8) * 0.22);
    const belly = taper(snake, (t) => 2.0 - 1.3 * t);

    return `<svg class="${cls}" viewBox="0 0 120 120" role="img" aria-label="عالم التوهان">
  <defs>
    <radialGradient id="${id}bg" cx="50%" cy="28%" r="80%">
      <stop offset="0" stop-color="#17293f"/><stop offset="1" stop-color="#070c15"/>
    </radialGradient>
    <linearGradient id="${id}gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffeab4"/><stop offset=".42" stop-color="#f5b942"/><stop offset="1" stop-color="#a3621a"/>
    </linearGradient>
    <linearGradient id="${id}tentDark" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8d5a14"/><stop offset=".32" stop-color="#c98d2a"/><stop offset=".62" stop-color="#a06a1b"/><stop offset="1" stop-color="#71460f"/>
    </linearGradient>
    <linearGradient id="${id}wood" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3d093"/><stop offset=".45" stop-color="#c99248"/><stop offset="1" stop-color="#7d4f1f"/>
    </linearGradient>
    <linearGradient id="${id}snake" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9df6f9"/><stop offset=".45" stop-color="#38e1e8"/><stop offset="1" stop-color="#0d7288"/>
    </linearGradient>
    <linearGradient id="${id}orange" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffd9c2"/><stop offset="1" stop-color="#d9471f"/>
    </linearGradient>
    <linearGradient id="${id}sweep" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".5" stop-color="#fff" stop-opacity=".5"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <filter id="${id}grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.15"/></feComponentTransfer>
    </filter>
    <filter id="${id}soft" x="-40%" y="-40%" width="180%" height="180%">
      <feDropShadow dx="0" dy="1.7" stdDeviation="1.4" flood-color="#000" flood-opacity=".6"/>
    </filter>
    <clipPath id="${id}plaque"><rect x="2" y="2" width="116" height="116" rx="30"/></clipPath>
    <clipPath id="${id}tentBody"><path d="M32 46 H88 L92 98 H28 Z"/></clipPath>
    <clipPath id="${id}canopy"><path d="M20 46 Q34 15 60 9 Q86 15 100 46 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 Z"/></clipPath>
  </defs>

  <g clip-path="url(#${id}plaque)">
    <rect x="2" y="2" width="116" height="116" rx="30" fill="url(#${id}bg)" stroke="#1d3350" stroke-width="2.5"/>

    <g class="mk-tent" filter="url(#${id}soft)">
      <path d="M32 46 H88 L92 98 H28 Z" fill="url(#${id}tentDark)"/>
      <g clip-path="url(#${id}tentBody)" stroke="#3d2508" stroke-opacity=".35" stroke-width="2.2">
        <path d="M40 46 L35 98"/><path d="M50 46 L47 98"/><path d="M70 46 L73 98"/><path d="M80 46 L85 98"/>
      </g>
      <path d="M20 46 Q34 15 60 9 Q86 15 100 46 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 q-5 5.4 -10 0 Z" fill="url(#${id}gold)"/>
      <g clip-path="url(#${id}canopy)" stroke="#8a5510" stroke-opacity=".3" stroke-width="2.6" fill="none">
        <path d="M60 10 L32 48"/><path d="M60 10 L46 48"/><path d="M60 10 L74 48"/><path d="M60 10 L88 48"/>
      </g>
      <path d="M60 10 V3" stroke="#c99248" stroke-width="2" stroke-linecap="round"/>
      <path d="M60 3 L73 7 L60 11 Z" fill="url(#${id}snake)"/>
      <path d="M49 98 V86 a11 11 0 0 1 22 0 V98 Z" fill="#0a1421" opacity=".9"/>
      <path d="M51 98 V86 a9 9 0 0 1 18 0 V98" fill="none" stroke="#ffd479" stroke-opacity=".45" stroke-width="1.2"/>
    </g>

    <g class="mk-windows">
      <circle cx="46" cy="64" r="9" fill="#0a1421" stroke="#ffd479" stroke-opacity=".65" stroke-width="1.3"/>
      <circle cx="74" cy="64" r="9" fill="#0a1421" stroke="#ffd479" stroke-opacity=".65" stroke-width="1.3"/>
    </g>

    <g class="mk-ladder" filter="url(#${id}soft)">
      <path class="rail" d="M13 106 C 14 88, 16 68, 18 49" fill="none" stroke="url(#${id}wood)" stroke-width="3.4" stroke-linecap="round"/>
      <path class="rail" d="M23 106 C 24 88, 26 68, 28 49" fill="none" stroke="url(#${id}wood)" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M13.8 105 C 15 87, 16.6 68, 18.6 50" fill="none" stroke="#ffeccb" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/>
      <g class="rungs" stroke="url(#${id}wood)" stroke-width="2.4" stroke-linecap="round">
        <path d="M13.9 99 h9.6"/><path d="M14.6 91 h9.6"/><path d="M15.3 83 h9.6"/><path d="M16 75 h9.6"/>
        <path d="M16.7 67 h9.6"/><path d="M17.4 59 h9.6"/><path d="M18.1 51 h9.6"/>
      </g>
    </g>

    <g class="mk-snake" filter="url(#${id}soft)">
      <path d="${body}" fill="url(#${id}snake)"/>
      <path d="${belly}" fill="#d8feff" opacity=".26"/>
      <g stroke="#0b6b7d" stroke-opacity=".33" stroke-width=".6" fill="none">
        <path d="M99 58 q3 1.6 1.4 4.6"/><path d="M98 66 q3 1.6 1.4 4.6"/><path d="M95 74 q3 1.6 1.4 4.6"/>
        <path d="M93 82 q3 1.6 1.4 4.6"/><path d="M93.6 90 q3 1.6 1.4 4.6"/><path d="M90 97 q3 1.6 1.4 4.6"/>
      </g>
      <ellipse cx="101.4" cy="51.2" rx="5.2" ry="4" fill="url(#${id}snake)" transform="rotate(-16 101.4 51.2)"/>
      <circle cx="103" cy="49.8" r="1.1" fill="#06121e"/>
      <circle cx="103.4" cy="49.4" r=".38" fill="#e9feff"/>
      <path d="M105.8 53.4 l5 1.4 m0 0 l2.4 -1.3 m-2.4 1.3 l2.2 1.7" stroke="#ff5d6c" stroke-width=".8" fill="none" stroke-linecap="round"/>
    </g>

    <g class="mk-xo">
      <path class="brush" d="M41 59 C 44.4 62.4, 47.8 65.8, 51.2 69.2" fill="none" stroke="url(#${id}orange)" stroke-width="4.6" stroke-linecap="round"/>
      <path class="brush" d="M51.2 59 C 47.8 62.4, 44.4 65.8, 41 69.2" fill="none" stroke="url(#${id}orange)" stroke-width="4.6" stroke-linecap="round"/>
      <circle class="brush" cx="74" cy="64" r="5.4" fill="none" stroke="url(#${id}snake)" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="28 5" transform="rotate(-40 74 64)"/>
    </g>

    <rect x="2" y="2" width="116" height="116" fill="url(#${id}grain)" opacity=".45"/>
    <rect class="mk-sweep" x="-60" y="0" width="60" height="120" fill="url(#${id}sweep)" opacity=".9"/>
  </g>
</svg>`;
  }

  /* ------------------------- علامات إكس أو ------------------------- */
  function glyph(mark, color) {
    const id = nid('gl');
    if (mark === 'O') {
      return `<svg class="glyph" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="18.5" fill="none" stroke="${color}" stroke-width="8.4" stroke-linecap="round" stroke-dasharray="100 15" transform="rotate(-42 30 30)"/></svg>`;
    }
    if (mark === '▲') {
      return `<svg class="glyph" viewBox="0 0 60 60" aria-hidden="true"><path d="M30 11 L50 47 L10 47 Z" fill="${color}" stroke="${color}" stroke-width="7" stroke-linejoin="round"/></svg>`;
    }
    if (mark === '■') {
      return `<svg class="glyph" viewBox="0 0 60 60" aria-hidden="true"><rect x="14" y="14" width="32" height="32" rx="7" fill="none" stroke="${color}" stroke-width="8" stroke-linejoin="round"/></svg>`;
    }
    return `<svg class="glyph" viewBox="0 0 60 60" aria-hidden="true"><path d="M14 14 C 22 24, 34 36, 46 46" fill="none" stroke="${color}" stroke-width="8.4" stroke-linecap="round"/><path d="M46 14 C 36 24, 24 36, 14 46" fill="none" stroke="${color}" stroke-width="8.4" stroke-linecap="round"/></svg>`;
  }

  /* ------------------------- الزهر ------------------------- */
  const PIPS = {
    1: [[30, 30]],
    2: [[17, 17], [43, 43]],
    3: [[15, 15], [30, 30], [45, 45]],
    4: [[17, 17], [43, 17], [17, 43], [43, 43]],
    5: [[17, 17], [43, 17], [30, 30], [17, 43], [43, 43]],
    6: [[17, 15], [43, 15], [17, 30], [43, 30], [17, 45], [43, 45]],
  };

  function die(face) {
    const id = nid('die');
    const pips = PIPS[face] || PIPS[1];
    const dots = pips.map(([x, y]) => `<circle class="pip" cx="${x}" cy="${y}" r="5" fill="url(#${id}pip)"/>`).join('');
    return `<svg class="die-svg" viewBox="0 0 60 60" data-face="${face || 1}" aria-hidden="true">
      <defs>
        <linearGradient id="${id}face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eef4fb"/><stop offset="1" stop-color="#c3d2e2"/>
        </linearGradient>
        <radialGradient id="${id}pip" cx="35%" cy="30%" r="80%">
          <stop offset="0" stop-color="#5a7a99"/><stop offset="1" stop-color="#0a1526"/>
        </radialGradient>
        <linearGradient id="${id}sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="54" height="54" rx="13" fill="url(#${id}face)" stroke="rgba(255,255,255,.75)" stroke-width="1.2"/>
      <rect x="3" y="3" width="54" height="54" rx="13" fill="none" stroke="rgba(6,18,30,.18)" stroke-width="2"/>
      <path d="M6 34 Q6 6 34 6" fill="none" stroke="url(#${id}sheen)" stroke-width="3" stroke-linecap="round"/>
      ${dots}
    </svg>`;
  }

  /* ------------------------- قطع السلم والتعبان ------------------------- */
  function token(color, label) {
    const id = nid('tk');
    return `<svg class="token-svg" viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <radialGradient id="${id}c" cx="34%" cy="26%" r="82%">
          <stop offset="0" stop-color="#ffffff"/><stop offset=".34" stop-color="${color}"/><stop offset="1" stop-color="#050d18"/>
        </radialGradient>
      </defs>
      <ellipse cx="20" cy="35.5" rx="11" ry="3.2" fill="#000" opacity=".38"/>
      <circle cx="20" cy="19" r="15.4" fill="url(#${id}c)" stroke="rgba(255,255,255,.45)" stroke-width="1.1"/>
      <circle cx="20" cy="19" r="10.4" fill="rgba(4,12,22,.34)"/>
      <path d="M11 13 a11 11 0 0 1 9 -5" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.6" stroke-linecap="round"/>
      <text x="20" y="24" text-anchor="middle" font-size="12" font-weight="800" fill="#f4fbff" font-family="Segoe UI, Tahoma, sans-serif">${esc(label)}</text>
    </svg>`;
  }

  /* ------------------------- شرر واحتفال ------------------------- */
  function sparks(host, colors, count) {
    if (!host) return;
    const n = count || 22;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'spark';
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.3;
      const dist = 46 + Math.random() * 90;
      p.style.setProperty('--dx', Math.cos(a) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(a) * dist + 'px');
      p.style.setProperty('--rot', Math.round(Math.random() * 540 - 270) + 'deg');
      p.style.left = '50%';
      p.style.top = '45%';
      p.style.background = (colors || ['#f5b942', '#38e1e8', '#ff8a5c', '#a78bfa'])[i % 4];
      p.style.animationDelay = (i % 6) * 22 + 'ms';
      host.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }

  /* ------------------------- المقدمة ------------------------- */
  function intro(done) {
    const host = document.getElementById('intro');
    if (!host) return done && done();
    const stage = host.querySelector('.intro-stage');
    const title = host.querySelector('.intro-title');
    if (title) {
      const word = 'عالم التوهان';
      title.innerHTML = word.split('').map((ch, i) => `<span style="animation-delay:${(i * 55) + 900}ms">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
    }
    if (stage) stage.insertAdjacentHTML('afterbegin', mark({ intro: true }));
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      host.classList.add('intro-out');
      try { sessionStorage.setItem('alam-intro', '1'); } catch (e) {}
      setTimeout(() => { host.remove(); done && done(); }, 420);
    };
    host.addEventListener('click', close);
    const skip = host.querySelector('.intro-skip');
    if (skip) skip.onclick = (e) => { e.stopPropagation(); close(); };
    setTimeout(close, 3200);
  }

  /* تسخين خدمة نايمة على Render قبل ما اللاعب يدوس */
  function warm(url) {
    try { fetch(url.replace(/\/$/, '') + '/healthz', { mode: 'no-cors', cache: 'no-store' }).catch(() => {}); } catch (e) {}
  }

  return { mark, glyph, die, token, sparks, intro, warm, taper, cubic, esc };
})();
