'use strict';
/* عالم التوهان — صفحة الهاب: شعار بيتجمع، أيقونات مرسومة، وتسخين الخدمات */
(function () {
  const logo = document.getElementById('hub-logo');
  if (logo && window.ART) logo.innerHTML = ART.mark();

  /* أيقونات الكروت: إكس وأو بالفرشاة */
  document.querySelectorAll('[data-glyph]').forEach((el) => {
    if (!window.ART) return;
    const mark = el.getAttribute('data-glyph');
    el.innerHTML = ART.glyph(mark, mark === 'X' ? '#ff8a5c' : '#7af0f4');
  });

  /* السلم والتعبان: سلم خشب وتعبان متعرج صغير */
  const sn = document.getElementById('ic-snakes');
  if (sn) {
    const a = { x: 12, y: 38 };
    const b = { x: 20, y: 9 };
    const pts = ART.cubic({ x: 30, y: 40 }, { x: 40, y: 30 }, { x: 26, y: 20 }, { x: 38, y: 10 }, 24);
    const body = ART.taper(pts, (t) => 2.4 - 1.6 * t);
    sn.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="13" fill="#0e1728" stroke="#f5b942" stroke-width="1.6"/>
      <path d="M${a.x} ${a.y} L${b.x} ${b.y}" stroke="#cf9848" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M${a.x + 6} ${a.y - 1} L${b.x + 6} ${b.y - 1}" stroke="#cf9848" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M${a.x + 1.4} ${a.y - 5} h5 M${a.x + 2.2} ${a.y - 12} h5 M${a.x + 3} ${a.y - 19} h5 M${a.x + 3.8} ${a.y - 26} h5" stroke="#e8b866" stroke-width="1.5" stroke-linecap="round"/>
      <path d="${body}" fill="#38e1e8"/>
      <circle cx="39" cy="9" r="2.6" fill="#7af0f4"/>
    </svg>`;
  }

  /* أتوبيس مرسوم */
  const ab = document.getElementById('ic-autobus');
  if (ab) {
    ab.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="13" fill="#0e1728" stroke="#a78bfa" stroke-width="1.6"/>
      <path d="M9 15 q0-3 3-3 h24 q3 0 3 3 v16 q0 3-3 3 H12 q-3 0-3-3 Z" fill="#8b6cf0"/>
      <path d="M11.5 16 q0-1.6 1.6-1.6 h9 v8 h-10.6 Z" fill="#0a1524"/>
      <path d="M25 14.4 h9 q1.6 0 1.6 1.6 v6.4 H25 Z" fill="#0a1524"/>
      <path d="M12 28 h24" stroke="#6d4fd6" stroke-width="1.4"/>
      <circle cx="16" cy="35.5" r="3.2" fill="#f5b942"/><circle cx="32" cy="35.5" r="3.2" fill="#f5b942"/>
      <circle cx="16" cy="35.5" r="1.2" fill="#3a2a06"/><circle cx="32" cy="35.5" r="1.2" fill="#3a2a06"/>
    </svg>`;
  }

  /* المقدمة: مرة واحدة في الجلسة */
  const intro = document.getElementById('intro');
  if (intro) {
    let seen = false;
    try { seen = sessionStorage.getItem('alam-intro') === '1'; } catch (e) {}
    if (seen) intro.remove();
    else if (window.ART) ART.intro();
  }

  /* تسخين الخدمات: بنفتح الطلبات بدري عشان أول ضغطة تبقى سريعة */
  const games = [
    'https://alam-xo.onrender.com',
    'https://alam-snakes.onrender.com',
    'https://alam-autobus.onrender.com',
  ];
  if (window.ART) {
    setTimeout(() => games.forEach((u, i) => setTimeout(() => ART.warm(u), i * 350)), 1400);
  }

  /* كارت اتضغط: نقول للاعب إن الخدمة بتصحى */
  const loading = document.getElementById('hub-loading');
  document.querySelectorAll('.card').forEach((card) => {
    const url = card.getAttribute('href');
    card.addEventListener('pointerdown', () => { if (window.ART && url) ART.warm(url); });
    card.addEventListener('click', () => {
      if (loading) {
        loading.classList.add('on');
        setTimeout(() => loading.classList.remove('on'), 45000);
      }
    });
  });
})();
