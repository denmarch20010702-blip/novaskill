/* Движение: плавное отталкивание плиток, магнитные кнопки, появление блоков, растущие цифры */
const FX = (() => {
  const $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const fmt = (n, d = 0) => n.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Плавный переход числа: step получает текущее значение */
  const runs = new WeakMap();
  const tween = (key, from, to, step, ms = 900) => {
    cancelAnimationFrame(runs.get(key));
    if (calm) { step(to); return; }
    const start = performance.now();
    const tick = now => {
      const t = clamp((now - start) / ms, 0, 1);
      step(t < 1 ? from + (to - from) * (1 - (1 - t) ** 3) : to);
      if (t < 1) runs.set(key, requestAnimationFrame(tick));
    };
    runs.set(key, requestAnimationFrame(tick));
  };
  const grow = (el, from, to, d = 0) => tween(el, from, to, v => { el.textContent = fmt(v, d); });

  const once = (els, threshold, fn) => {
    const io = new IntersectionObserver(items => items.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) { io.unobserve(target); fn(target); }
    }), { threshold });
    els.forEach(el => io.observe(el));
  };
  once($$('[data-count]'), .6, el => grow(el, 0, +el.dataset.count, +(el.dataset.d || 0)));

  /* Появление блоков при прокрутке */
  if (!calm) {
    const els = $$('.head, main .card, main .panel').filter(el => !el.closest('.hero'));
    els.forEach(el => el.classList.add('wait'));
    once(els, .08, el => { el.classList.add('in'); setTimeout(() => el.classList.remove('wait', 'in'), 1000); });
  }

  /* Полоса прокрутки в шапке */
  const bar = document.querySelector('.progress');
  const progress = () => { bar.style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`; };
  addEventListener('scroll', progress, { passive: true }); progress();

  /* Волна при нажатии на стекло */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.glass, .switch button');
    if (!b || calm) return;
    const r = b.getBoundingClientRect(), w = document.createElement('i');
    w.className = 'wave';
    w.style.left = `${e.clientX - r.left}px`; w.style.top = `${e.clientY - r.top}px`;
    b.append(w);
    setTimeout(() => w.remove(), 700);
  });

  if (mouse && !calm) {
    const c = { x: -999, y: -999, over: null };
    let raf = 0, idle = 0;

    /* Плитки: мягко отходят от курсора. Отклик одинаков для всех, настройка здесь */
    const TILE = { shift: 4, lift: 4, reach: 110, ease: 240 };   // сдвиг и подъём края, px; радиус, px; плавность, мс
    let tiles = [];
    const io = new IntersectionObserver(items => items.forEach(i => { tiles.find(t => t.el === i.target).seen = i.isIntersecting; }));
    // Часть плиток создаёт app.js, поэтому собираем их, когда страница готова
    document.addEventListener('DOMContentLoaded', () => {
      tiles = $$('[data-tile]').map(el => ({ el, seen: false, x: 0, y: 0, rx: 0, ry: 0 }));
      tiles.forEach(t => io.observe(t.el));
    });

    const moveTile = (t, k) => {
      const r = t.el.getBoundingClientRect();
      const left = r.left - t.x, top = r.top - t.y, w = r.width, h = r.height;
      const dx = c.x - clamp(c.x, left, left + w), dy = c.y - clamp(c.y, top, top + h);
      const dist = Math.hypot(dx, dy);
      const goal = { x: 0, y: 0, rx: 0, ry: 0 };
      if (dist === 0) {
        const nx = (c.x - left) / w * 2 - 1, ny = (c.y - top) / h * 2 - 1;
        // Угол зависит от размера, чтобы край любой плитки поднимался на одинаковую высоту
        const angle = side => Math.atan(TILE.lift / (side / 2)) * 180 / Math.PI;
        goal.x = -nx * TILE.shift; goal.y = -ny * TILE.shift;
        goal.rx = -ny * angle(h); goal.ry = nx * angle(w);
        t.el.style.setProperty('--mx', `${c.x - left}px`);
        t.el.style.setProperty('--my', `${c.y - top}px`);
      } else if (dist < TILE.reach) {
        const force = (1 - dist / TILE.reach) ** 2 * TILE.shift;
        goal.x = -dx / dist * force; goal.y = -dy / dist * force;
      }
      t.el.classList.toggle('lit', dist === 0);
      let rest = 0;
      for (const [key, unit] of [['x', 'px'], ['y', 'px'], ['rx', 'deg'], ['ry', 'deg']]) {
        t[key] += (goal[key] - t[key]) * k;
        rest += Math.abs(goal[key] - t[key]);
        t.el.style.setProperty(`--${key.length > 1 ? key : `t${key}`}`, `${t[key].toFixed(3)}${unit}`);
      }
      return rest;
    };

    /* Кнопки притягиваются к курсору */
    let magnet = null;
    const pull = el => {
      if (magnet && magnet !== el) magnet.style.translate = '';
      magnet = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${c.x - r.left}px`); el.style.setProperty('--my', `${c.y - r.top}px`);
      const [ox = 0, oy = 0] = (el.style.translate || '').split(' ').map(parseFloat);
      el.style.translate = `${clamp((c.x - r.left - r.width / 2 + ox) * .16, -9, 9)}px ${clamp((c.y - r.top - r.height / 2 + oy) * .22, -6, 6)}px`;
    };

    let last = 0;
    const loop = now => {
      const k = 1 - Math.exp(-Math.min(now - last, 50) / TILE.ease);
      last = now;
      let rest = 0;
      tiles.forEach(t => { if (t.seen) rest += moveTile(t, k); });
      idle = rest < .02 ? idle + 1 : 0;
      raf = idle < 8 ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => { idle = 0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };

    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      c.x = e.clientX; c.y = e.clientY;
      const t = e.target.closest ? e.target : document.body;
      pull(t.closest('.glass:not(.round)'));
      wake();
    }, { passive: true });
    addEventListener('scroll', wake, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { c.x = c.y = -9999; pull(null); wake(); });
  }

  return { calm, mouse, fmt, clamp, tween, grow };
})();
