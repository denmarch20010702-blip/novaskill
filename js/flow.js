/* Первый экран: 176 стеклянных частиц, каждая – один контакт среднего дня августа */
{
  const { calm, clamp } = FX;
  const stage = document.querySelector('.stage'), canvas = stage.querySelector('canvas'), ctx = canvas.getContext('2d');
  const caption = document.querySelector('#flowText'), buttons = [...document.querySelectorAll('[data-shape]')];
  const [june, july, august] = DATA.months.map(m => m.contacts), N = august;
  const warm = DATA.funnel.warm.steps.map(p => Math.round(N * p / 100));   // 176, 113, 32, 12
  const evening = Math.round(N * DATA.evening.share);                      // 113
  let W = 0, H = 0, R = 6, labels = [], pills = [], shape = 'staff', raf = 0;
  const tip = { x: -999, y: -999 };

  /* Стеклянная бусина: заранее нарисованная картинка для каждого цвета */
  const tones = { brown: ['#c79a74', '#6b4229', '#2f1a0f'], tan: ['#fff3e0', '#d3ab7f', '#93694a'], silver: ['#ffffff', '#c3c9d1', '#838b95'], blue: ['#c6e7fb', '#3d8fc6', '#15507a'], green: ['#c4efd3', '#38945d', '#14532f'] };
  const sprites = {};
  for (const [name, [light, mid, dark]] of Object.entries(tones)) {
    const s = sprites[name] = document.createElement('canvas'); s.width = s.height = 64;
    const c = s.getContext('2d');
    let g = c.createRadialGradient(26, 40, 3, 32, 32, 30);
    g.addColorStop(0, light); g.addColorStop(.5, mid); g.addColorStop(1, dark);
    c.fillStyle = g; c.globalAlpha = .93; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
    c.globalAlpha = 1; g = c.createRadialGradient(23, 18, 0, 23, 18, 14);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0');
    c.fillStyle = g; c.beginPath(); c.ellipse(24, 19, 13, 9, -.6, 0, 7); c.fill();
  }
  const dots = Array.from({ length: N }, () => ({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, tone: 'brown', r: 1 }));

  const shapes = {
    /* Число 12 */
    staff() {
      const t = document.createElement('canvas'); t.width = W; t.height = H;
      const c = t.getContext('2d', { willReadFrequently: true });
      c.font = `800 ${Math.min(H * .92, W * .74)}px Manrope, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('12', W / 2, H * .53);
      const px = c.getImageData(0, 0, W, H).data;
      const pick = (s, o) => { const out = []; for (let y = s * o; y < H; y += s) for (let x = s * o; x < W; x += s) if (px[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 120) out.push([x, y]); return out; };
      // Подбираем шаг сетки, при котором в цифры помещается ровно 176 частиц
      let best = null, step = 0;
      for (let s = 30; s > 5 && !(best && best.length === N); s -= .1) for (const o of [.2, .5, .8]) {
        const p = pick(s, o);
        if (p.length >= N && (!best || p.length < best.length)) { best = p; step = s; }
      }
      return { r: Math.min(step * .46, 12), pts: dots.map((_, i) => [...best?.[i] || [W / 2, H / 2], 'brown']), labels: [] };
    },
    /* Рост: ядро июня, кольца июля и августа */
    growth() {
      const side = W < 420 ? 116 : 160, R0 = Math.min((W - side) / 2 - 10, H * .46), k = R0 / Math.sqrt(N), cx = (W - side) / 2, cy = H / 2;
      const x = cx + R0 + (W < 420 ? 16 : 30), w = side - 24, row = W < 420 ? 62 : 72;
      return {
        r: k * .78,
        pts: dots.map((_, i) => { const a = i * 2.39996, q = k * Math.sqrt(i + .5); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q, i < june ? 'brown' : i < july ? 'tan' : 'blue']; }),
        labels: [],
        // Овалы справа: цвет и число совпадают с частицами этого месяца
        pills: [['brown', `Июнь ${june}`, june], ['tan', `Июль +${july - june}`, july], ['blue', `Август +${august - july}`, august]].map(([tone, text, total], i) => ({ x, y: cy + (i - 1) * row, w, tone, text, total })),
      };
    },
    /* 24 столбца по часу, вечерние четыре – с 18:30 */
    evening() {
      const pad = 8, cw = (W - pad * 2) / 24, s = cw / 2, v = Math.min(H * .74 / 15, s * 1.9), base = H - 44, count = Array(24).fill(0);
      const col = i => i < evening ? 18 + i % 4 : (i - evening) % 20 < 18 ? (i - evening) % 20 : (i - evening) % 20 + 4;
      const pts = dots.map((_, i) => { const c = col(i), n = count[c]++; return [pad + cw * c + cw / 2 + (n % 2 ? s / 2 : -s / 2), base - v * (Math.floor(n / 2) + .5), i < evening ? 'blue' : 'tan']; });
      const top = base - v * 15 - 14;
      return { r: Math.min(s, v) * .47, pts, line: base, labels: [[pad + cw * 20, top, `Вечером ${evening}`, 'center'], [pad + cw * 18, base + 24, '18:30', 'center'], [pad + cw * 22, base + 24, '22:30', 'center'], [pad + cw * 8, base - v * 2 - 16, `В остальные 20 часов ${N - evening}`, 'center']] };
    },
    /* Воронка: снизу оплатившие, выше те, кто остановился раньше */
    funnel() {
      // Ряды снизу вверх. Суммы по группам: 12 оплат, 32 заказа, 113 диалогов, 176 обращений
      const rows = [3, 4, 5, 6, 7, 7, 8, 9, 10, 11, 13, 14, 16, 19, 21, 23], most = 23;
      const side = W < 420 ? 128 : 150, s = (W - side) / most, v = Math.min((H - 50) / (rows.length + 1.5), s * 1.5);
      const cx = (W - side) / 2, tone = k => k < warm[3] ? 'green' : k < warm[2] ? 'blue' : k < warm[1] ? 'brown' : 'silver';
      const pts = [], edge = {}, gap = { green: 0, blue: .5, brown: 1, silver: 1.5 }, base = (H + (rows.length + 1.5) * v) / 2;
      rows.forEach((len, r) => { for (let i = 0; i < len; i++) { const k = pts.length, t = tone(k), y = base - (r + .5 + gap[t]) * v; pts.push([cx + (i - (len - 1) / 2) * s, y, t]); edge[k] = y; } });
      const mid = (a, b) => (edge[a] + edge[b - 1]) / 2 + 5, lx = W - side + 12;
      return { r: Math.min(s, v) * .46, pts, labels: [[lx, mid(warm[1], N), `Обратились ${N}`, 'left'], [lx, mid(warm[2], warm[1]), `Диалог ${warm[1]}`, 'left'], [lx, mid(warm[3], warm[2]), `Заказ ${warm[2]}`, 'left'], [lx, mid(0, warm[3]), `Оплата ${warm[3]}`, 'left']] };
    },
  };
  const texts = {
    staff: '12 менеджеров закроют обычный поток: 10 в базовом штате и 2 в резерве.',
    growth: `Ядро – ${june} контакта июня. Кольца: прирост июля ${july - june} и августа ${august - july}.`,
    evening: `${evening} из ${N} контактов приходят за четыре вечерних часа. В часовых столбцах средний темп.`,
    funnel: `Из ${N} контактов дня при текущей воронке полностью оплатят ${warm[3]}.`,
  };

  const build = () => {
    const s = shapes[shape]();
    R = s.r; labels = s.labels; pills = s.pills || []; stage.line = s.line;
    dots.forEach((d, i) => { [d.tx, d.ty, d.tone] = s.pts[i]; if (calm) { d.x = d.tx; d.y = d.ty; } });
    alpha = calm ? 1 : 0; wake();
  };
  const pillTones = { brown: ['#6b4229', '#fff8ec'], tan: ['#dcb88f', '#2c1b11'], blue: ['#2873a6', '#ffffff'] };
  let alpha = 0, size = 6;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    size += (R - size) * (calm ? 1 : .1);
    alpha = Math.min(1, alpha + .02);
    if (stage.line) { ctx.globalAlpha = alpha * .5; ctx.fillStyle = '#5a3a27'; ctx.fillRect(8, stage.line + 1, W - 16, 1); }
    ctx.globalAlpha = .16; ctx.fillStyle = '#3b2417';
    dots.forEach(d => { ctx.beginPath(); ctx.ellipse(d.x + size * .3, d.y + size * .75, size, size * .7, 0, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1;
    dots.forEach(d => ctx.drawImage(sprites[d.tone], d.x - size, d.y - size, size * 2, size * 2));
    ctx.font = `700 ${W < 420 ? 14 : 16}px Manrope, sans-serif`;
    pills.forEach(p => {
      const [back, ink] = pillTones[p.tone], h = W < 420 ? 48 : 54;
      ctx.globalAlpha = alpha; ctx.textAlign = 'center';
      ctx.fillStyle = back; ctx.beginPath(); ctx.roundRect(p.x, p.y - h / 2, p.w, h, h / 2); ctx.fill();
      ctx.strokeStyle = '#ffffffb3'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = ink; ctx.font = `800 ${W < 420 ? 14 : 17}px Manrope, sans-serif`; ctx.fillText(p.text, p.x + p.w / 2, p.y - 2);
      ctx.font = `600 13px Manrope, sans-serif`; ctx.fillText(`всего ${p.total}`, p.x + p.w / 2, p.y + 15);
    });
    ctx.font = `700 ${W < 420 ? 14 : 16}px Manrope, sans-serif`;
    labels.forEach(([x, y, text, align]) => {
      ctx.globalAlpha = alpha; ctx.textAlign = align;
      ctx.fillStyle = '#2c1b11'; ctx.fillText(text, x, y);
    });
    ctx.globalAlpha = 1;
  };
  const loop = () => {
    let rest = 1 - alpha + Math.abs(R - size);
    const reach = Math.min(86, W * .17);
    dots.forEach(d => {
      let ax = (d.tx - d.x) * .035, ay = (d.ty - d.y) * .035;
      const dx = d.x - tip.x, dy = d.y - tip.y, q = Math.hypot(dx, dy) || 1;
      if (q < reach) { const f = (1 - q / reach) * 3.2; ax += dx / q * f; ay += dy / q * f; }
      d.vx = (d.vx + ax) * .84; d.vy = (d.vy + ay) * .84; d.x += d.vx; d.y += d.vy;
      // Силы учитываем тоже: в крайней точке колебания скорость нулевая, но частица ещё не на месте
      rest += Math.abs(d.vx) + Math.abs(d.vy) + Math.abs(ax) + Math.abs(ay);
    });
    draw();
    raf = rest > .5 && seen ? requestAnimationFrame(loop) : 0;
  };
  let seen = true;
  const wake = () => { if (calm) { draw(); return; } if (!raf && seen) raf = requestAnimationFrame(loop); };

  const fit = () => {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), fresh = !W;
    if (!r.width || (Math.round(r.width) === W && Math.round(r.height) === H)) return;
    W = Math.round(r.width); H = Math.round(r.height);
    canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    if (fresh) dots.forEach(p => { p.x = Math.random() * W; p.y = Math.random() * H; });
    build();
  };
  const setShape = name => {
    shape = name; caption.textContent = texts[name];
    canvas.setAttribute('aria-label', texts[name]);
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.shape === name));
    if (W) build();
  };
  buttons.forEach(b => b.addEventListener('click', () => setShape(b.dataset.shape)));
  const at = e => { const r = canvas.getBoundingClientRect(); tip.x = e.clientX - r.left; tip.y = e.clientY - r.top; wake(); };
  const away = () => { tip.x = tip.y = -999; wake(); };
  // Палец раздвигает частицы, только когда ведёт по ним: касание на месте ничего не меняет
  let from = null;
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') {
      if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 10) return;
      from = null;
    }
    at(e);
  }, { passive: true });
  ['pointerleave', 'pointercancel'].forEach(t => canvas.addEventListener(t, away));
  canvas.addEventListener('pointerup', e => { if (e.pointerType === 'touch') away(); });
  /* Нажатие мышью: ударная волна */
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') { from = { x: e.clientX, y: e.clientY }; return; }
    if (calm) return;
    at(e);
    dots.forEach(d => { const dx = d.x - tip.x, dy = d.y - tip.y, q = Math.hypot(dx, dy) || 1, f = clamp(3200 / (q + 60), 0, 34); d.vx += dx / q * f; d.vy += dy / q * f; });
    wake();
  });
  new IntersectionObserver(([i]) => { seen = i.isIntersecting; if (seen) wake(); }).observe(canvas);
  setShape('staff');
  new ResizeObserver(fit).observe(canvas); fit();
  document.fonts?.ready.then(() => { if (W) build(); });
}
