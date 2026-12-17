/* Plataforma Investir — lógica do site (código legível, sem minificar) */
{
'use strict';

/* ---------- 1. Utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, c = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
const brl = (v, c = 2) => v == null || isNaN(v) ? '—' : 'R$ ' + nf(v, c);
const brlCurto = v => {
  if (v == null || isNaN(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return 'R$ ' + nf(v / 1e9, 1) + ' bi';
  if (a >= 1e6) return 'R$ ' + nf(v / 1e6, 1) + ' mi';
  if (a >= 1e4) return 'R$ ' + nf(v / 1e3, 0) + ' mil';
  return brl(v, 0);
};
const pct = (v, c = 2) => v == null || isNaN(v) ? '—' : nf(v, c) + '%';
const sinal = (v, c = 2) => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : '') + nf(v, c) + '%';
const cls = v => v > 0 ? 'alta' : v < 0 ? 'baixa' : '';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const celular = () => matchMedia('(max-width: 820px)').matches;
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const slug = s => semAcento(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hoje = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const dataBR = s => { // aceita AAAA-MM-DD ou DD/MM/AAAA
  if (!s) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
};
const fmtData = d => d ? d.toLocaleDateString('pt-BR') : '—';
// Fora do claude.ai (preview local ou GitHub Pages) o site pode embutir Google Maps e carregar mapas remotos.
const PERMITE_EXTERNO = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /\.github\.io$/.test(location.hostname);
const store = {
  get(k, d) { try { const v = localStorage.getItem('pi.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pi.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue sem lembrar */ } }
};
async function carregar(nome) {
  try {
    const r = await fetch('dados/' + nome + '.json', { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) { return null; }
}
const ICO = {
  selic: '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-6 10 6z"/></svg>',
  cdi: '<svg viewBox="0 0 24 24"><path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/></svg>',
  ipca: '<svg viewBox="0 0 24 24"><path d="M5 6h2l2 10h9l2-7H8"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg>',
  real: '<svg viewBox="0 0 24 24"><path d="M12 3v18M17 7c0-2-2-3-5-3S7 5 7 7.5 9 11 12 11.5s5 1.5 5 4-2 3.5-5 3.5-5-1-5-3"/></svg>',
  dolar: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
  ibov: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  link: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>'
};

/* ---------- 2. Dados ---------- */
const D = { ind: null, acoes: [], fiis: [], tes: null, hist: {}, mestres: null, imoveis: [] };

/* ---------- 3. Tutorial (balões) ---------- */
let tutorial = store.get('tutorial', true);
const balao = $('#balao');
let alvoBalao = null, timerBalao = 0, ultimoToque = 0;
function aplicarTutorial() {
  document.body.classList.toggle('tutorial', tutorial);
  const ch = $('#chaveTutorial');
  ch.setAttribute('aria-checked', String(tutorial));
  $('#estadoTutorial').textContent = tutorial ? 'ligado' : 'desligado';
  ch.title = tutorial ? 'Desligar os balões de explicação' : 'Ligar os balões de explicação';
  if (!tutorial) esconderBalao();
}
function mostrarBalao(el) {
  const txt = el.getAttribute('data-tip');
  if (!txt) return;
  alvoBalao = el;
  balao.textContent = txt;
  balao.hidden = false;
  const r = el.getBoundingClientRect(), b = balao.getBoundingClientRect();
  let top = r.top - b.height - 10;
  if (top < 70) top = Math.min(r.bottom + 10, innerHeight - b.height - 8);
  let left = r.left + r.width / 2 - b.width / 2;
  left = Math.max(8, Math.min(left, innerWidth - b.width - 8));
  balao.style.top = top + 'px';
  balao.style.left = left + 'px';
}
function esconderBalao() { balao.hidden = true; alvoBalao = null; clearTimeout(timerBalao); }
document.addEventListener('pointerover', e => {
  if (!tutorial || e.pointerType === 'touch' || Date.now() - ultimoToque < 800) return;
  const t = e.target.closest('[data-tip]');
  if (t && t !== alvoBalao) mostrarBalao(t);
  else if (!t) esconderBalao();
});
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  ultimoToque = Date.now();
  if (!tutorial) return;
  const t = e.target.closest('[data-tip]');
  if (t) { mostrarBalao(t); clearTimeout(timerBalao); timerBalao = setTimeout(esconderBalao, 5000); }
  else esconderBalao();
}, { passive: true });
document.addEventListener('focusin', e => {
  if (!tutorial) return;
  const t = e.target.closest('[data-tip]');
  if (t) mostrarBalao(t);
});
addEventListener('scroll', () => { if (alvoBalao && Date.now() - ultimoToque > 600) esconderBalao(); }, { passive: true });
$('#chaveTutorial').addEventListener('click', () => {
  tutorial = !tutorial;
  store.set('tutorial', tutorial);
  aplicarTutorial();
});

/* ---------- 4. Navegação por abas (hash) ---------- */
const VIEWS = ['inicio', 'guia', 'aprender', 'mercado', 'simulador', 'mestres', 'imoveis', 'ajustes'];
let viewAtual = '';
function rotear() {
  let v = location.hash.replace('#', '');
  if (!VIEWS.includes(v)) v = 'inicio';
  if (v === viewAtual) return;
  viewAtual = v;
  VIEWS.forEach(n => { $('#v-' + n).hidden = n !== v; });
  $$('.nav').forEach(a => a.classList.toggle('on', a.dataset.view === v));
  esconderBalao();
  scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
  if (v === 'inicio') { desenharInicio(); }
  if (v === 'simulador') simular();
  if (v === 'imoveis' && modoImovel === 'mapa') abrirMapa();
  dispatchEvent(new Event('resize'));
}
addEventListener('hashchange', rotear);

/* ---------- 5. Mapa-múndi (máscara de terra em faixas de 5°) ---------- */
// Cada faixa: latitude do topo -> lista de [longitude inicial, final]. Desenho estilizado, não é cartografia exata.
const TERRA = {
  85: [],
  80: [[-95, -60], [-55, -20], [45, 65], [95, 105]],
  75: [[-120, -75], [-70, -18], [10, 30], [50, 70], [88, 115], [135, 150]],
  70: [[-165, -140], [-130, -60], [-55, -22], [18, 32], [55, 180]],
  65: [[-165, -140], [-140, -62], [-52, -35], [-24, -13], [12, 180]],
  60: [[-165, -95], [-78, -65], [-50, -42], [5, 165]],
  55: [[-165, -150], [-135, -95], [-80, -58], [-8, 2], [8, 140], [155, 163]],
  50: [[-128, -55], [-6, 2], [-5, 140], [142, 144]],
  45: [[-125, -60], [-2, 28], [41, 47], [54, 135], [140, 145]],
  40: [[-124, -72], [-9, 3], [8, 18], [20, 45], [50, 120], [125, 130], [135, 142]],
  35: [[-118, -80], [-10, 10], [10, 32], [34, 122], [130, 141]],
  30: [[-115, -97], [-82, -80], [-15, 35], [35, 57], [57, 122]],
  25: [[-110, -97], [-84, -74], [-17, 38], [39, 60], [68, 90], [92, 120]],
  20: [[-105, -88], [-17, 40], [42, 52], [72, 85], [95, 110], [120, 124]],
  15: [[-92, -83], [-75, -62], [-17, 45], [74, 80], [98, 109], [121, 126]],
  10: [[-80, -60], [-13, 48], [80, 82], [99, 104], [122, 126]],
  5: [[-80, -50], [8, 42], [95, 105], [109, 119], [120, 125]],
  0: [[-80, -35], [9, 40], [100, 118], [131, 150]],
  '-5': [[-78, -35], [12, 40], [105, 115], [140, 150]],
  '-10': [[-76, -38], [13, 40], [44, 50], [130, 142]],
  '-15': [[-75, -39], [12, 40], [44, 50], [123, 146]],
  '-20': [[-70, -40], [13, 35], [44, 48], [114, 152]],
  '-25': [[-70, -48], [15, 33], [114, 153]],
  '-30': [[-72, -52], [17, 31], [116, 152]],
  '-35': [[-73, -57], [115, 118], [135, 150], [172, 178]],
  '-40': [[-73, -63], [145, 148], [168, 176]],
  '-45': [[-75, -65], [167, 172]],
  '-50': [[-75, -66]],
  '-55': [[-72, -65]],
  '-60': [[-65, -55]],
  '-65': [[-180, 180]],
  '-70': [[-180, 180]],
  '-75': [[-180, 180]],
  '-80': [[-180, 180]]
};
function ehTerra(lat, lon) {
  const topo = Math.min(85, Math.ceil(lat / 5) * 5 - (lat % 5 === 0 ? 0 : 0));
  let faixa = Math.ceil(lat / 5) * 5;
  if (faixa > 85) faixa = 85;
  if (faixa < -80) faixa = -80;
  const f = TERRA[String(faixa)] || TERRA[faixa] || [];
  return f.some(([a, b]) => lon >= a && lon <= b) && topo !== null;
}

/* ---------- 6. Globo 3D (Three.js) com alternativa 2D ---------- */
let globoIniciado = false;
function iniciarGlobo() {
  if (globoIniciado) return;
  globoIniciado = true;
  const cv = $('#globo');
  const N = celular() ? 3800 : 7000;
  const pontos = [];
  const ouro = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ouro * i;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    const lat = Math.asin(y) * 180 / Math.PI, lon = Math.atan2(z, x) * 180 / Math.PI;
    pontos.push({ x, y, z, terra: ehTerra(lat, lon) });
  }
  if (window.THREE) {
    try { globo3D(cv, pontos); return; } catch (e) { /* sem WebGL: usa a versão 2D */ }
  }
  globo2D(cv, pontos);
}
function globo3D(cv, pontos) {
  const T = window.THREE;
  const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2));
  const cena = new T.Scene();
  const cam = new T.PerspectiveCamera(40, 1, 0.1, 100);
  cam.position.set(0, 0.25, 3.6);
  const grupo = new T.Group();
  grupo.rotation.z = 0.35;
  cena.add(grupo);
  // núcleo escuro
  grupo.add(new T.Mesh(new T.SphereGeometry(0.985, 48, 48), new T.MeshBasicMaterial({ color: 0x120d08 })));
  // pontos de terra e oceano
  const mk = (lista, cor, tam, op) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(lista.flatMap(p => [p.x, p.y, p.z]), 3));
    return new T.Points(g, new T.PointsMaterial({ color: cor, size: tam, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }));
  };
  grupo.add(mk(pontos.filter(p => p.terra), 0xffc970, 0.024, 0.95));
  grupo.add(mk(pontos.filter((p, i) => !p.terra && i % 3 === 0), 0x8a5a20, 0.012, 0.35));
  // halo (textura gerada em canvas)
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g2 = c.getContext('2d'), gr = g2.createRadialGradient(128, 128, 60, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,170,60,0.0)'); gr.addColorStop(0.42, 'rgba(255,170,60,0.32)'); gr.addColorStop(1, 'rgba(255,140,30,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, 256, 256);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  halo.scale.set(3.2, 3.2, 1);
  cena.add(halo);
  // anéis em órbita
  const aneis = [];
  [[1.32, 0.9, 0.0], [1.5, 1.3, 0.6]].forEach(([r, rx, ry]) => {
    const a = new T.Mesh(new T.TorusGeometry(r, 0.0035, 8, 160), new T.MeshBasicMaterial({ color: 0xe9b45c, transparent: true, opacity: 0.45 }));
    a.rotation.x = rx; a.rotation.y = ry; cena.add(a); aneis.push(a);
  });
  // satélites (pontinhos brilhando nos anéis)
  const sats = aneis.map(a => {
    const s = new T.Mesh(new T.SphereGeometry(0.025, 12, 12), new T.MeshBasicMaterial({ color: 0xfff0c8 }));
    a.add(s); return s;
  });
  // arcos saindo do Brasil
  const vec = (lat, lon, r = 1) => { const la = lat * Math.PI / 180, lo = lon * Math.PI / 180; return new T.Vector3(Math.cos(la) * Math.cos(lo) * r, Math.sin(la) * r, Math.cos(la) * Math.sin(lo) * r); };
  const sp = vec(-23.5, -46.6);
  [[40.7, -74], [51.5, -0.1], [35.7, 139.7], [-33.9, 18.4]].forEach(([la, lo]) => {
    const fim = vec(la, lo), meio = sp.clone().add(fim).multiplyScalar(0.5).normalize().multiplyScalar(1.45);
    const curva = new T.QuadraticBezierCurve3(sp, meio, fim);
    const geo = new T.BufferGeometry().setFromPoints(curva.getPoints(60));
    grupo.add(new T.Line(geo, new T.LineBasicMaterial({ color: 0xffb54d, transparent: true, opacity: 0.7 })));
  });
  const ajustar = () => {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    ren.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  const obsGlobo = new ResizeObserver(ajustar); obsGlobo.observe(cv);
  ajustar();
  let alvoX = 0, alvoY = 0;
  cv.parentElement.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    alvoX = ((e.clientX - r.left) / r.width - 0.5) * 0.5;
    alvoY = ((e.clientY - r.top) / r.height - 0.5) * 0.3;
  });
  let t = 0;
  const quadro = () => {
    t += 0.016;
    grupo.rotation.y += 0.0028;
    grupo.rotation.x += (alvoY - grupo.rotation.x) * 0.04;
    cam.position.x += (alvoX - cam.position.x) * 0.04;
    cam.lookAt(0, 0, 0);
    aneis[0].rotation.z = t * 0.25; aneis[1].rotation.z = -t * 0.18;
    sats[0].position.set(1.32, 0, 0); sats[1].position.set(0, 1.5, 0);
    halo.material.opacity = 0.85 + Math.sin(t * 1.4) * 0.15;
    ren.render(cena, cam);
    if (!RM && !document.hidden && viewAtual === 'inicio') requestAnimationFrame(quadro);
    else setTimeout(() => requestAnimationFrame(quadro), 600);
  };
  ren.render(cena, cam);
  if (RM) { ren.render(cena, cam); new ResizeObserver(() => ren.render(cena, cam)).observe(cv); }
  else quadro();
}
function globo2D(cv, pontos) {
  const ctx = cv.getContext('2d');
  let rot = 0;
  const desenha = () => {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio, 2);
    cv.width = w * dpr; cv.height = h * dpr; ctx.scale(dpr, dpr);
    const R = Math.min(w, h) * 0.36, cx = w / 2, cy = h / 2;
    const gr = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.35);
    gr.addColorStop(0, 'rgba(255,170,60,0.15)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    for (const p of pontos) {
      const x = p.x * Math.cos(rot) - p.z * Math.sin(rot), z = p.x * Math.sin(rot) + p.z * Math.cos(rot);
      if (z < 0) continue;
      ctx.fillStyle = p.terra ? `rgba(255,201,112,${0.35 + z * 0.65})` : 'rgba(138,90,32,0.25)';
      const s = p.terra ? 1.6 : 0.8;
      ctx.fillRect(cx + x * R, cy - p.y * R, s, s);
    }
    rot += 0.004;
    if (!RM && viewAtual === 'inicio') requestAnimationFrame(desenha);
  };
  desenha();
}

/* ---------- 7. Mapa-múndi pontilhado (2D) ---------- */
function desenharMapa() {
  const cv = $('#mapa');
  if (!cv) return;
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio, 2);
  if (!w) return;
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const passo = w < 400 ? 2.6 : 2.2;
  for (let lat = 80; lat > -60; lat -= passo) {
    for (let lon = -170; lon < 180; lon += passo) {
      if (!ehTerra(lat, lon)) continue;
      const x = (lon + 180) / 360 * w, y = (80 - lat) / 140 * h;
      const br = lon > -75 && lon < -34 && lat < 6 && lat > -34; // Brasil em destaque
      ctx.fillStyle = br ? '#ffd894' : 'rgba(233,180,92,.38)';
      ctx.beginPath(); ctx.arc(x, y, br ? 1.7 : 1.1, 0, 7); ctx.fill();
    }
  }
  // marcador em São Paulo
  const x = (-46.6 + 180) / 360 * w, y = (80 + 23.5) / 140 * h;
  const gr = ctx.createRadialGradient(x, y, 0, x, y, 22);
  gr.addColorStop(0, 'rgba(255,190,90,.9)'); gr.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3dc'; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
  ctx.font = '600 12px Manrope, sans-serif'; ctx.fillStyle = '#f4ece0';
  ctx.fillText('B3, São Paulo', Math.min(x + 9, w - 90), y + 4);
}
const obsMapa = new ResizeObserver(() => desenharMapa());
obsMapa.observe($('#mapa'));

/* ---------- 8. Gráfico de linhas (SVG) ---------- */
function graficoLinhas(el, series, op = {}) {
  const desenhar = () => {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const m = { t: 14, r: 12, b: 26, l: op.margemEsq ?? 54 };
    const todos = series.flatMap(s => s.pts.map(p => p[1]));
    let min = Math.min(...todos), max = Math.max(...todos);
    if (op.zero) min = Math.min(0, min);
    const folga = (max - min) * 0.08 || 1; min -= op.zero ? 0 : folga; max += folga;
    const n = series[0].pts.length;
    const X = i => m.l + i / (n - 1) * (W - m.l - m.r);
    const Y = v => m.t + (1 - (v - min) / (max - min)) * (H - m.t - m.b);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(op.rotulo || 'Gráfico')}"><defs>`;
    series.forEach((s, k) => { svg += `<linearGradient id="g${op.id}${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.cor}" stop-opacity=".35"/><stop offset="1" stop-color="${s.cor}" stop-opacity="0"/></linearGradient>`; });
    svg += `<filter id="br${op.id}"><feGaussianBlur stdDeviation="3"/></filter></defs>`;
    for (let i = 0; i <= 4; i++) {
      const v = min + (max - min) * i / 4, y = Y(v);
      svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" stroke="rgba(233,180,92,.09)"/>`;
      svg += `<text x="${m.l - 8}" y="${y + 4}" text-anchor="end" fill="#8a7d6a" font-size="11">${esc(op.fmtY ? op.fmtY(v) : nf(v, 0))}</text>`;
    }
    const nx = W < 500 ? 3 : 6;
    for (let i = 0; i <= nx; i++) {
      const idx = Math.round(i / nx * (n - 1));
      svg += `<text x="${X(idx)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === nx ? 'end' : 'middle'}" fill="#8a7d6a" font-size="11">${esc(op.fmtX ? op.fmtX(series[0].pts[idx][0], idx) : idx)}</text>`;
    }
    series.forEach((s, k) => {
      const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
      if (op.area !== false && k === 0) svg += `<path d="${d}L${X(n - 1)} ${H - m.b}L${X(0)} ${H - m.b}Z" fill="url(#g${op.id}${k})"/>`;
      svg += `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="5" opacity=".35" filter="url(#br${op.id})"/>`;
      svg += `<path class="linha-anim" d="${d}" fill="none" stroke="${s.cor}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    svg += `<line class="mira" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="rgba(255,216,148,.5)" stroke-dasharray="3 3" opacity="0"/>`;
    series.forEach((s, k) => { svg += `<circle class="pt${k}" r="5" fill="${s.cor}" stroke="#14110e" stroke-width="2" opacity="0"/>`; });
    svg += '</svg><div class="dica" hidden></div>';
    el.innerHTML = svg;
    if (!RM && !el.dataset.animou) {
      el.dataset.animou = '1';
      $$('.linha-anim', el).forEach(p => {
        const L = p.getTotalLength();
        p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
        p.getBoundingClientRect();
        p.style.transition = 'stroke-dashoffset 1.6s cubic-bezier(.2,.8,.2,1)';
        p.style.strokeDashoffset = 0;
      });
    }
    const sv = $('svg', el), dica = $('.dica', el), mira = $('.mira', el);
    const mover = e => {
      const r = sv.getBoundingClientRect();
      const i = Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - m.l) / (W - m.l - m.r) * (n - 1))));
      mira.setAttribute('x1', X(i)); mira.setAttribute('x2', X(i)); mira.setAttribute('opacity', 1);
      series.forEach((s, k) => { const c = $('.pt' + k, el); c.setAttribute('cx', X(i)); c.setAttribute('cy', Y(s.pts[i][1])); c.setAttribute('opacity', 1); });
      dica.hidden = false;
      dica.innerHTML = esc(op.fmtX ? op.fmtX(series[0].pts[i][0], i, true) : i) + '<br>' + series.map(s => `<b style="color:${s.cor}">${esc(s.nome)}:</b> ${esc(op.fmtY ? op.fmtY(s.pts[i][1], true) : nf(s.pts[i][1]))}`).join('<br>');
      dica.style.left = Math.max(70, Math.min(X(i), W - 70)) + 'px';
      dica.style.top = Math.min(...series.map(s => Y(s.pts[i][1]))) + 'px';
    };
    sv.addEventListener('pointermove', mover);
    sv.addEventListener('pointerdown', mover);
    sv.addEventListener('pointerleave', () => { dica.hidden = true; mira.setAttribute('opacity', 0); series.forEach((s, k) => $('.pt' + k, el).setAttribute('opacity', 0)); });
  };
  if (el._obs) el._obs.disconnect();
  el._obs = new ResizeObserver(desenhar);
  el._obs.observe(el);
  delete el.dataset.animou;
  desenhar();
}
const fmtSemana = (s, i, longo) => { const d = dataBR(s); return d ? d.toLocaleDateString('pt-BR', longo ? { day: '2-digit', month: '2-digit', year: 'numeric' } : { month: 'short', year: '2-digit' }) : s; };

/* ---------- 9. INÍCIO ---------- */
const INDICADORES = [
  { k: 'selic', nome: 'Selic', ico: 'selic', val: d => pct(d.selic_meta_aa) + ' a.a.', n: d => d.selic_meta_aa, ex: 'Juro básico do país, definido pelo Banco Central.',
    tip: 'Selic: a taxa de juros "mãe" do Brasil, decidida pelo Banco Central a cada 45 dias. Quando ela sobe, a renda fixa rende mais e os empréstimos ficam mais caros.',
    dt: d => 'Meta em vigor (série do Banco Central válida até ' + d.selic_data + ', data da próxima reunião do Copom)' },
  { k: 'cdi', nome: 'CDI', ico: 'cdi', val: d => pct(d.cdi_aa) + ' a.a.', n: d => d.cdi_aa, ex: 'A régua da renda fixa. CDB "100% do CDI" rende isso.',
    tip: 'CDI: a taxa que os bancos usam para emprestar dinheiro entre si. Fica colado na Selic. É a régua para saber se um investimento rendeu bem: "rendeu 100% do CDI" quer dizer que acompanhou essa taxa.',
    dt: d => 'Banco Central, ' + d.cdi_data },
  { k: 'ipca', nome: 'Inflação (IPCA 12 meses)', ico: 'ipca', val: d => pct(d.ipca_12m), n: d => d.ipca_12m, ex: 'Quanto os preços subiram em um ano.',
    tip: 'IPCA: a inflação oficial. Mostra quanto os preços do supermercado, aluguel, transporte etc. subiram. Se seu dinheiro rende menos que isso, você está perdendo poder de compra.',
    dt: d => { const m = dataBR(d.ipca_mes_ref); return 'IBGE via Banco Central, até ' + (m ? m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : d.ipca_mes_ref); } },
  { k: 'real', nome: 'Juro real', ico: 'real', val: d => pct(d.juro_real_aprox), n: d => d.juro_real_aprox, ex: 'O que sobra do CDI depois de tirar a inflação.',
    tip: 'Juro real: quanto o dinheiro cresce DE VERDADE, já descontada a inflação. Conta: (1 + CDI) ÷ (1 + IPCA) − 1. Hoje está alto, o que favorece a renda fixa.',
    dt: d => 'Calculado com o CDI e o IPCA acima' },
  { k: 'dolar', nome: 'Dólar', ico: 'dolar', val: d => brl(d.dolar_ptax, 4).replace(/0+$/, ''), n: d => d.dolar_ptax, ex: 'Quanto custa 1 dólar em reais.',
    tip: 'Dólar (PTAX): a cotação oficial média do dólar calculada pelo Banco Central. Mexe com preço de gasolina, eletrônicos e viagens.',
    dt: d => 'PTAX de venda, Banco Central, ' + d.dolar_data },
  { k: 'ibov', nome: 'Ibovespa', ico: 'ibov', val: d => nf(d.ibovespa, 0) + ' pts', n: d => d.ibovespa, ex: 'A "nota" média da bolsa brasileira.',
    tip: 'Ibovespa: índice com as ações mais negociadas da B3. Ele é medido em pontos. Se sobe, a bolsa em geral subiu. Variação do mês e de 12 meses ao lado.',
    dt: d => `Yahoo Finance, ${d.ibov_data} · mês ${sinal(d.ibov_var_mes)} · 12 meses ${sinal(d.ibov_var_12m)}` }
];
function renderIndicadores() {
  const d = D.ind;
  if (!d) { $('#indicadores').innerHTML = '<p class="sub">Não consegui ler dados/indicadores.json. Rode o build.py de novo.</p>'; return; }
  $('#indicadores').innerHTML = INDICADORES.map((x, i) => `
    <article class="card ind tilt" data-tip="${esc(x.tip)}" style="animation-delay:${i * 70}ms">
      <div class="barra-mini" aria-hidden="true">${[40, 70, 52, 88, 64].map((h, j) => `<i style="height:${(h + i * 7 + j * 3) % 100}%"></i>`).join('')}</div>
      <div class="rot"><span class="ico">${ICO[x.ico]}</span>${esc(x.nome)}</div>
      <div class="num" data-alvo="${x.n(d)}" data-fmt="${x.k}">${esc(x.val(d))}</div>
      <p class="ex">${esc(x.ex)}</p>
      <p class="dt">${esc(x.dt(d))}</p>
    </article>`).join('');
  if (!RM) contarNumeros();
}
function contarNumeros() {
  $$('#indicadores .num').forEach(el => {
    const alvo = +el.dataset.alvo, k = el.dataset.fmt, item = INDICADORES.find(x => x.k === k);
    const t0 = performance.now(), dur = 1200;
    const passo = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - (1 - p) ** 3;
      const fake = Object.assign({}, D.ind);
      const campo = { selic: 'selic_meta_aa', cdi: 'cdi_aa', ipca: 'ipca_12m', real: 'juro_real_aprox', dolar: 'dolar_ptax', ibov: 'ibovespa' }[k];
      fake[campo] = alvo * e;
      el.textContent = item.val(fake);
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}
function passosTotais() { return 1 + MODULOS.length; }
function passosFeitos() { return (store.get('respostas', null)?.fim ? 1 : 0) + store.get('aulas', []).filter(id => MODULOS.some(m => m.id === id)).length; }
function renderGauge() {
  const tot = passosTotais(), feitos = passosFeitos(), p = feitos / tot;
  const R = 100, C = 2 * Math.PI * R, arco = C * 0.75;
  const ticks = Array.from({ length: 28 }, (_, i) => {
    const a = (135 + i * 270 / 27) * Math.PI / 180;
    const r1 = 116, r2 = i % 3 === 0 ? 126 : 121;
    return `<line x1="${130 + Math.cos(a) * r1}" y1="${130 + Math.sin(a) * r1}" x2="${130 + Math.cos(a) * r2}" y2="${130 + Math.sin(a) * r2}" stroke="${i / 27 <= p ? '#ffd894' : '#4a3e31'}" stroke-width="2" stroke-linecap="round"/>`;
  }).join('');
  const ang = (135 + 270 * p) * Math.PI / 180;
  $('#gauge').innerHTML = `
    <svg viewBox="0 0 260 260" aria-label="Progresso ${Math.round(p * 100)}%">
      <defs>
        <linearGradient id="gg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9a6421"/><stop offset=".6" stop-color="#e9b45c"/><stop offset="1" stop-color="#fff0c8"/></linearGradient>
        <filter id="gb"><feGaussianBlur stdDeviation="6"/></filter>
      </defs>
      ${ticks}
      <circle cx="130" cy="130" r="${R}" fill="none" stroke="#241e18" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arco} ${C}" transform="rotate(135 130 130)"/>
      <circle class="g-arco" cx="130" cy="130" r="${R}" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arco * p} ${C}" transform="rotate(135 130 130)" filter="url(#gb)" opacity=".7"/>
      <circle class="g-arco" cx="130" cy="130" r="${R}" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arco * p} ${C}" transform="rotate(135 130 130)"/>
      <circle cx="${130 + Math.cos(ang) * R}" cy="${130 + Math.sin(ang) * R}" r="9" fill="#fff3dc" stroke="#e9b45c" stroke-width="3" ${p ? '' : 'opacity="0"'}/>
      <circle cx="130" cy="130" r="70" fill="#15110d" stroke="rgba(233,180,92,.15)"/>
    </svg>
    <div class="valor"><b>${Math.round(p * 100)}%</b><span>${feitos} de ${tot} passos</span></div>`;
  if (!RM) $$('.g-arco', $('#gauge')).forEach(c => {
    c.style.strokeDasharray = `0 ${C}`; c.getBoundingClientRect();
    c.style.transition = 'stroke-dasharray 1.4s cubic-bezier(.2,.8,.2,1)'; c.style.strokeDasharray = `${arco * p} ${C}`;
  });
  const resp = store.get('respostas', null);
  const prox = MODULOS.find(m => !store.get('aulas', []).includes(m.id));
  if (!resp?.fim) { $('#gaugeTxt').textContent = 'Primeiro passo: responder o questionário "Me guie".'; $('#gaugeBtn').href = '#guia'; $('#gaugeBtn').textContent = 'Fazer o questionário'; }
  else if (prox) { $('#gaugeTxt').textContent = 'Próxima aula: ' + prox.titulo; $('#gaugeBtn').href = '#aprender'; $('#gaugeBtn').textContent = 'Continuar a trilha'; }
  else { $('#gaugeTxt').textContent = 'Trilha completa. Agora é praticar no simulador e seguir estudando.'; $('#gaugeBtn').href = '#simulador'; $('#gaugeBtn').textContent = 'Abrir o simulador'; }
}
function renderIbov() {
  const h = D.hist['^BVSP'];
  if (!h || !h.length) { $('#graficoIbov').innerHTML = '<p class="sub">Histórico indisponível.</p>'; return; }
  const v = (h[h.length - 1][1] / h[0][1] - 1) * 100;
  $('#ibovVar').textContent = '12 meses ' + sinal(v);
  $('#ibovVar').className = 'pill ' + cls(v);
  graficoLinhas($('#graficoIbov'), [{ nome: 'Ibovespa', cor: '#ffc970', pts: h }], { id: 'ib', fmtX: fmtSemana, fmtY: (y, l) => l ? nf(y, 0) + ' pts' : nf(y / 1000, 0) + ' mil', rotulo: 'Ibovespa no último ano' });
  const ult = dataBR(h[h.length - 1][0]);
  $('#notaIbov').textContent = `Um ponto por semana (fechamento semanal, Yahoo Finance). O último ponto aparece como ${fmtData(ult)} porque o cálculo semanal marca cada semana pelo domingo que a encerra; ele traz o preço de ${D.ind?.ibov_data || 'hoje'}. Por isso o valor (${nf(h[h.length - 1][1], 0)}) pode diferir um pouco do card acima (${D.ind ? nf(D.ind.ibovespa, 0) : '—'}): foram coletados em momentos diferentes do pregão.${D.ind ? ` A variação de 12 meses do gráfico (${sinal(v)}) também difere da do card (${sinal(D.ind.ibov_var_12m)}): o gráfico parte do fechamento da primeira semana (${fmtData(dataBR(h[0][0]))}), e o card compara com o pregão de exatamente 1 ano atrás.` : ''}`;
}
let inicioDesenhado = false;
function desenharInicio() {
  renderGauge();
  if (!inicioDesenhado) { inicioDesenhado = true; requestAnimationFrame(iniciarGlobo); }
  desenharMapa();
}

/* ---------- 10. ME GUIE (questionário) ---------- */
const PERGUNTAS = [
  { k: 'objetivo', p: 'Para que você quer investir?', tip: 'Seu objetivo muda tudo: dinheiro para emergência pede segurança; aposentadoria pode aceitar mais oscilação.', ops: [
    ['seguranca', 'Ter um dinheiro guardado e seguro', 'Uma reserva para imprevistos'], ['compra', 'Comprar algo', 'Casa, carro, viagem, estudo'],
    ['aposentadoria', 'Aposentadoria e liberdade', 'Viver de renda no futuro'], ['crescer', 'Fazer o dinheiro crescer', 'Quero aprender e ver o patrimônio aumentar']] },
  { k: 'prazo', p: 'Quando vai precisar desse dinheiro?', tip: 'Prazo é o tempo até você precisar do dinheiro. Quanto mais longo, mais tempo para atravessar as quedas.', ops: [
    ['0', 'Em menos de 1 ano', ''], ['1', 'Entre 1 e 3 anos', ''], ['2', 'Entre 3 e 10 anos', ''], ['3', 'Daqui a mais de 10 anos', '']] },
  { k: 'sobra', p: 'Quanto sobra por mês, em média?', tip: 'Valor que sobra depois de pagar todas as contas. Investir pouco todo mês vale mais que muito de vez em quando.', ops: [
    ['0', 'Nada, às vezes falta', ''], ['1', 'Até R$ 300', ''], ['2', 'De R$ 300 a R$ 1.000', ''], ['3', 'Mais de R$ 1.000', '']] },
  { k: 'reserva', p: 'Você tem reserva de emergência?', tip: 'Reserva de emergência: dinheiro guardado para imprevistos (doença, desemprego, conserto). O ideal é de 3 a 6 meses do seu custo de vida, num lugar seguro e de resgate rápido.', ops: [
    ['nao', 'Não tenho', ''], ['parte', 'Tenho uma parte', 'Menos de 3 meses de gastos'], ['sim', 'Sim, completa', '3 a 6 meses ou mais']] },
  { k: 'divida', p: 'Tem dívida cara, como cartão rotativo ou cheque especial?', tip: 'Dívida cara: juros do cartão rotativo e do cheque especial passam de 100% ao ano. Nenhum investimento seguro rende isso; quitar é o melhor "investimento".', ops: [
    ['sim', 'Sim, tenho', 'Cartão, cheque especial, empréstimo pessoal'], ['controle', 'Só parcelas sob controle', 'Financiamento ou parcelas sem juros'], ['nao', 'Não tenho dívidas', '']] },
  { k: 'queda', p: 'Seu investimento caiu 20% em um mês. O que você faz?', tip: 'Risco: investimentos de bolsa sobem e descem. Esta pergunta mede como você reage, o que importa mais do que a teoria.', ops: [
    ['0', 'Vendo tudo na hora', 'Não aguento ver o dinheiro sumindo'], ['1', 'Fico nervoso, mas espero', 'Sei que pode voltar'], ['2', 'Aproveito para comprar mais', 'Queda é oportunidade']] },
  { k: 'exp', p: 'Qual a sua experiência com investimentos?', tip: 'Não tem resposta errada. Começar do zero é o mais comum.', ops: [
    ['0', 'Nunca investi', ''], ['1', 'Só poupança', ''], ['2', 'Já tenho renda fixa', 'Tesouro, CDB'], ['3', 'Já tenho ações ou FIIs', '']] },
  { k: 'prefere', p: 'O que você prefere?', tip: 'Renda mensal: receber dinheiro todo mês (aluguéis de fundos, dividendos). Crescimento: deixar tudo render e só usar lá na frente.', ops: [
    ['renda', 'Renda todo mês', 'Ver dinheiro caindo na conta'], ['crescimento', 'Crescimento', 'Deixar o patrimônio aumentar'], ['ambos', 'Os dois / não sei', '']] }
];
let resp = store.get('respostas', { passo: 0 }) || { passo: 0 };
function renderGuia() {
  const area = $('#guiaArea');
  if (resp.fim) return renderResultado();
  const i = Math.min(resp.passo || 0, PERGUNTAS.length - 1), q = PERGUNTAS[i];
  area.innerHTML = `
    <div class="quiz-wrap card">
      <div class="prog" data-tip="Quanto falta para terminar o questionário."><i style="width:${(i / PERGUNTAS.length) * 100}%"></i></div>
      <div class="pergunta">
        <span class="num-p">Pergunta ${i + 1} de ${PERGUNTAS.length}</span>
        <h2 data-tip="${esc(q.tip)}">${esc(q.p)}</h2>
        <div class="opcoes">${q.ops.map(([v, t, s]) => `
          <button class="opcao ${resp[q.k] === v ? 'sel' : ''}" data-v="${esc(v)}" data-tip="Toque para escolher: ${esc(t)}."><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</button>`).join('')}
        </div>
        <div class="nav-q">
          <button class="btn" id="qVoltar" ${i ? '' : 'disabled'} data-tip="Volta para a pergunta anterior.">Voltar</button>
          <button class="btn" id="qZerar" data-tip="Apaga as respostas e recomeça.">Recomeçar</button>
        </div>
      </div>
    </div>`;
  requestAnimationFrame(() => { const w = $('.prog i', area); if (w) w.style.width = ((i + (resp[q.k] ? 1 : 0)) / PERGUNTAS.length) * 100 + '%'; });
  $$('.opcao', area).forEach(b => b.addEventListener('click', () => {
    resp[q.k] = b.dataset.v;
    $$('.opcao', area).forEach(x => x.classList.toggle('sel', x === b));
    setTimeout(() => {
      if (i + 1 >= PERGUNTAS.length) resp.fim = true; else resp.passo = i + 1;
      store.set('respostas', resp);
      renderGuia(); renderGauge();
      $('#v-guia').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
    }, RM ? 0 : 260);
  }));
  $('#qVoltar').addEventListener('click', () => { resp.passo = Math.max(0, i - 1); store.set('respostas', resp); renderGuia(); });
  $('#qZerar').addEventListener('click', zerarGuia);
}
function zerarGuia() { resp = { passo: 0 }; store.set('respostas', resp); renderGuia(); renderGauge(); }
function calcularPerfil(r) {
  const obj = { seguranca: 0, compra: 0.5, aposentadoria: 1.5, crescer: 2 }[r.objetivo] ?? 0;
  let s = (+r.prazo || 0) + (+r.queda || 0) * 1.5 + (+r.exp || 0) * 0.6 + obj;
  let perfil = s <= 3.5 ? 'conservador' : s <= 6.5 ? 'moderado' : 'arrojado';
  const motivos = [];
  if (r.prazo === '0') { perfil = 'conservador'; motivos.push('você vai precisar do dinheiro em menos de 1 ano, e dinheiro de curto prazo não deve ficar exposto a quedas'); }
  else if (r.prazo === '1' && perfil === 'arrojado') { perfil = 'moderado'; motivos.push('o prazo de 1 a 3 anos é curto para atravessar uma queda forte da bolsa'); }
  if (r.queda === '0' && perfil !== 'conservador') { perfil = 'conservador'; motivos.push('você disse que venderia tudo numa queda; isso faz quem tem ações realizar prejuízo'); }
  return { perfil, s, motivos };
}
const PERFIS = {
  conservador: { nome: 'Conservador', texto: 'Você valoriza segurança e prefere ver o dinheiro crescendo devagar, sem sustos. Isso não é defeito: é o ponto de partida certo para quem está começando ou tem prazo curto.' },
  moderado: { nome: 'Moderado', texto: 'Você aceita alguma oscilação em troca de ganhar mais no longo prazo, desde que a base esteja protegida. A maior parte fica na renda fixa e uma parte menor vai, aos poucos, para a bolsa.' },
  arrojado: { nome: 'Arrojado', texto: 'Você tem prazo longo e estômago para quedas. Pode ter uma fatia maior em ações e no exterior, sabendo que haverá anos ruins no meio do caminho. Mesmo assim, a reserva vem antes.' }
};
const CAMINHOS = [
  { id: 'conservador', nome: 'Seguro', cats: [['Renda fixa pós (Selic/CDI)', 65], ['Inflação (IPCA+)', 25], ['Fundos imobiliários', 5], ['Ações Brasil', 5], ['Exterior', 0]],
    pros: 'Oscila pouco, dá para dormir tranquilo, ótimo com os juros altos de hoje.', contras: 'Cresce menos no longo prazo; parte do ganho vai para o imposto.', riscos: 'Juros caírem e o rendimento diminuir; títulos IPCA+ oscilam se vendidos antes do vencimento.' },
  { id: 'moderado', nome: 'Equilibrado', cats: [['Renda fixa pós (Selic/CDI)', 40], ['Inflação (IPCA+)', 25], ['Fundos imobiliários', 15], ['Ações Brasil', 12], ['Exterior', 8]],
    pros: 'Mistura proteção e crescimento; a renda fixa segura as quedas da bolsa.', contras: 'Vai ter meses negativos; exige paciência e estudo da parte de bolsa.', riscos: 'Queda da bolsa e dos FIIs; variação do dólar na parte do exterior.' },
  { id: 'arrojado', nome: 'Crescimento', cats: [['Renda fixa pós (Selic/CDI)', 20], ['Inflação (IPCA+)', 20], ['Fundos imobiliários', 15], ['Ações Brasil', 30], ['Exterior', 15]],
    pros: 'Maior potencial de crescimento em 10, 20 anos.', contras: 'Quedas de 20% ou 30% acontecem e podem durar anos.', riscos: 'Perder dinheiro se vender na hora errada; concentração em poucos ativos; câmbio.' }
];
const TRILHA_PADRAO = [
  { passo: 'Saiba para onde vai seu dinheiro', texto: 'Anote ganhos e gastos por um mês.' },
  { passo: 'Quite as dívidas caras', texto: 'Juros de cartão e cheque especial são maiores que qualquer investimento.' },
  { passo: 'Monte a reserva de emergência', texto: 'Alguns meses de custo de vida em Tesouro Selic ou CDB de liquidez diária.' },
  { passo: 'Comece pela renda fixa', texto: 'Tesouro Direto e CDBs com garantia do FGC.' },
  { passo: 'Aporte todo mês', texto: 'A constância vale mais que o valor.' }
];
function proximosPassos(r) {
  const base = (D.mestres?.trilha?.length ? D.mestres.trilha : TRILHA_PADRAO).map(x => ({ ...x }));
  const achar = re => base.find(x => re.test(semAcento(x.passo)));
  const divida = achar(/divida/), reserva = achar(/reserva/), gastos = achar(/para onde vai|gastos/);
  if (divida) {
    if (r.divida === 'sim') { divida.extra = 'Este é o seu passo número 1. Liste as dívidas, comece pela de juro mais alto e tente trocar por um empréstimo mais barato (consignado, por exemplo).'; base.splice(base.indexOf(divida), 1); base.unshift(divida); }
    else divida.feito = true;
  }
  if (reserva) {
    if (r.reserva === 'sim') reserva.feito = true;
    else reserva.extra = r.reserva === 'parte' ? 'Você já começou: complete até ter de 3 a 6 meses de gastos antes de ir para a bolsa.' : 'Antes de pensar em bolsa, junte de 3 a 6 meses do seu custo de vida em algo seguro e de resgate no mesmo dia.';
  }
  if (gastos && r.sobra === '0') gastos.extra = 'Hoje não sobra dinheiro: o foco agora é organizar o orçamento e achar R$ 50 por mês. É assim que todo mundo começa.';
  if (r.exp === '0' || r.exp === '1') { const est = achar(/estud/); if (est) est.extra = 'Use a aba Aprender: aulas de 3 minutos, na ordem.'; }
  if (r.prazo === '0') { const rv = achar(/renda variavel/); if (rv) rv.extra = 'Com prazo menor que 1 ano, deixe a bolsa para depois: dinheiro de curto prazo fica na renda fixa de resgate rápido.'; }
  return base;
}
function renderResultado() {
  const r = resp, { perfil, motivos } = calcularPerfil(r), P = PERFIS[perfil];
  const passos = proximosPassos(r);
  const notaRenda = r.prefere === 'renda' ? 'Você prefere renda mensal: em qualquer caminho, fundos imobiliários e ações pagadoras de dividendos são as categorias que costumam gerar dinheiro todo mês. Estude-as na aba Aprender antes de escolher qualquer uma.' :
    r.prefere === 'crescimento' ? 'Você prefere crescimento: reinvestir tudo o que render é o que faz a bola de neve crescer.' : '';
  $('#guiaArea').innerHTML = `
    <article class="card perfil-hero" data-tip="Seu perfil de investidor, calculado pelas respostas. Ele pode mudar com o tempo, conforme você aprende e sua vida muda.">
      <div class="selo-perfil">Perfil<br>${esc(P.nome)}</div>
      <div style="display:grid;gap:10px">
        <h2 style="font-size:28px;margin:0">Seu perfil hoje: ${esc(P.nome)}</h2>
        <p>${esc(P.texto)}</p>
        ${motivos.length ? `<p class="sub">Ajustamos para ${esc(P.nome.toLowerCase())} porque ${esc(motivos.join('; '))}.</p>` : ''}
        ${notaRenda ? `<p class="sub">${esc(notaRenda)}</p>` : ''}
        <div><button class="btn peq" id="qRefazer" data-tip="Apaga as respostas e faz o questionário de novo.">Refazer o questionário</button></div>
      </div>
    </article>
    <h2 class="secao">Seus próximos passos, em ordem</h2>
    <ol class="passos" data-tip="A trilha em que os principais educadores financeiros concordam, reorganizada para a sua situação. Os passos que você já cumpriu aparecem marcados.">
      ${passos.map(x => `<li class="${x.feito ? 'feito' : ''}"><div><b>${esc(x.passo)}${x.feito ? ' (você já fez)' : ''}</b><span>${esc(x.texto)}</span>${x.extra ? `<span style="display:block;color:var(--ouro2);margin-top:4px">${esc(x.extra)}</span>` : ''}</div></li>`).join('')}
    </ol>
    <h2 class="secao">3 caminhos possíveis</h2>
    <p class="sub" style="margin:-6px 0 14px">Exemplos de divisão por CATEGORIA, não por produto. O destacado combina com o seu perfil. Os percentuais valem para o dinheiro de longo prazo, depois da reserva pronta.</p>
    <div class="caminhos">
      ${CAMINHOS.map(c => `
        <article class="card caminho ${c.id === perfil ? 'destaque' : ''}" data-tip="Caminho ${esc(c.nome)}: como dividir o dinheiro entre tipos de investimento. Não diz qual produto comprar; isso você escolhe estudando.">
          ${c.id === perfil ? '<span class="tag">Combina com você</span>' : ''}
          <h3>${esc(c.nome)}</h3>
          ${c.cats.map(([n, v]) => `<div class="cat" data-tip="${esc(DICA_CAT[n] || n)}"><span>${esc(n)}</span><span class="trilho-b"><i style="width:${v}%"></i></span><b>${v}%</b></div>`).join('')}
          <div class="pros-contras">
            <p class="p"><span>Prós:</span> ${esc(c.pros)}</p>
            <p class="c"><span>Contras:</span> ${esc(c.contras)}</p>
            <p class="r"><span>Riscos:</span> ${esc(c.riscos)}</p>
          </div>
        </article>`).join('')}
    </div>
    <p class="fonte">Suas respostas ficam salvas só neste navegador. Conteúdo educativo, não é recomendação de investimento.</p>`;
  $('#qRefazer').addEventListener('click', zerarGuia);
}
const DICA_CAT = {
  'Renda fixa pós (Selic/CDI)': 'Renda fixa pós-fixada: rende conforme a Selic ou o CDI. Ex.: Tesouro Selic, CDB de liquidez diária. Oscila muito pouco.',
  'Inflação (IPCA+)': 'Títulos atrelados à inflação: pagam a inflação mais um juro fixo. Protegem o poder de compra no longo prazo.',
  'Fundos imobiliários': 'FIIs: cotas de fundos donos de imóveis ou dívidas imobiliárias. Costumam pagar renda mensal, isenta de IR para pessoa física.',
  'Ações Brasil': 'Pedaços de empresas brasileiras. Sobem e descem bastante; para o longo prazo.',
  'Exterior': 'Investimentos fora do Brasil (ex.: ETFs que acompanham a bolsa americana). Diversificam e protegem da alta do dólar.'
};

/* ---------- 11. APRENDER ---------- */
function ilu(tipo) {
  const a = (attr, de, ate, dur = '2.4s', extra = '') => RM ? '' : `<animate attributeName="${attr}" values="${de};${ate};${de}" dur="${dur}" repeatCount="indefinite" ${extra}/>`;
  const moeda = (x, y, r, d = '0s') => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#mo)" stroke="#b98234" stroke-width="2">${a('cy', y, y - 8, '2.6s', `begin="${d}"`)}</circle></g>`;
  const defs = '<defs><radialGradient id="mo" cx=".35" cy=".3"><stop offset="0" stop-color="#fff1c9"/><stop offset=".5" stop-color="#e9b45c"/><stop offset="1" stop-color="#8a5a1c"/></radialGradient><linearGradient id="ba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd894"/><stop offset="1" stop-color="#6e4917"/></linearGradient></defs>';
  const W = 'viewBox="0 0 300 140" preserveAspectRatio="xMidYMid meet"';
  const T = {
    crescer: `${[30, 50, 70, 95, 120].map((h, i) => `<rect x="${60 + i * 40}" y="${125 - h}" width="22" height="${h}" rx="11" fill="url(#ba)">${a('height', h, h * 0.8, '3s', `begin="${i * 0.2}s"`)}${a('y', 125 - h, 125 - h * 0.8, '3s', `begin="${i * 0.2}s"`)}</rect>`).join('')}`,
    bola: `<path d="M30 120 C 120 118, 190 100, 270 20" fill="none" stroke="#e9b45c" stroke-width="3" stroke-dasharray="6 6">${RM ? '' : '<animate attributeName="stroke-dashoffset" from="0" to="-48" dur="1.5s" repeatCount="indefinite"/>'}</path>${moeda(60, 112, 8)}${moeda(150, 100, 13, '.4s')}${moeda(240, 52, 20, '.8s')}`,
    inflacao: `<path d="M120 40h70l-8 50h-54z" fill="none" stroke="#e9b45c" stroke-width="3"/><circle cx="135" cy="104" r="6" fill="#e9b45c"/><circle cx="172" cy="104" r="6" fill="#e9b45c"/><text x="215" y="58" fill="#ee8f7d" font-size="26" font-weight="800">↑</text>${moeda(80, 70, 22)}<circle cx="80" cy="70" r="22" fill="#0d0b09" opacity=".0">${a('r', 0, 14, '3s')}${a('opacity', 0, 0.6, '3s')}</circle>`,
    escudo: `<path d="M150 18l50 18v34c0 30-22 50-50 58-28-8-50-28-50-58V36z" fill="rgba(233,180,92,.12)" stroke="#e9b45c" stroke-width="3">${a('stroke-width', 3, 6)}</path><path d="M128 72l15 15 30-32" fill="none" stroke="#ffd894" stroke-width="5" stroke-linecap="round"/>`,
    banco: `<path d="M90 50l60-30 60 30z" fill="url(#ba)"/>${[100, 130, 160, 190].map(x => `<rect x="${x}" y="56" width="12" height="50" rx="4" fill="#e9b45c" opacity=".8"/>`).join('')}<rect x="85" y="108" width="130" height="10" rx="4" fill="#e9b45c"/>${moeda(245, 90, 14)}`,
    pizza: `<circle cx="150" cy="70" r="50" fill="#2a2219"/><path d="M150 70 L150 20 A50 50 0 0 1 197 86 Z" fill="#ffd894"/><path d="M150 70 L197 86 A50 50 0 0 1 110 100 Z" fill="#e9b45c"/><path d="M150 70 L110 100 A50 50 0 0 1 150 20 Z" fill="#8a5a1c">${RM ? '' : '<animateTransform attributeName="transform" type="rotate" values="0 150 70;8 150 70;0 150 70" dur="3s" repeatCount="indefinite"/>'}</path>`,
    predio: `${[[90, 60], [130, 90], [175, 45]].map(([x, h], i) => `<rect x="${x}" y="${125 - h}" width="36" height="${h}" rx="4" fill="rgba(233,180,92,.15)" stroke="#e9b45c" stroke-width="2"/>${Array.from({ length: Math.floor(h / 18) }, (_, j) => `<rect x="${x + 8}" y="${130 - h + j * 18}" width="8" height="8" fill="#ffd894">${a('opacity', 1, 0.2, (2 + i * 0.5 + j * 0.3) + 's')}</rect><rect x="${x + 20}" y="${130 - h + j * 18}" width="8" height="8" fill="#ffd894" opacity=".5"/>`).join('')}`).join('')}`,
    zigue: `<polyline points="20,100 60,60 90,90 130,40 160,95 200,30 230,110 280,20" fill="none" stroke="#ee8f7d" stroke-width="3" stroke-linejoin="round" stroke-dasharray="400" stroke-dashoffset="0">${RM ? '' : '<animate attributeName="stroke-dashoffset" values="400;0" dur="2.5s" repeatCount="indefinite"/>'}</polyline><path d="M20 115 C 100 110, 180 80, 280 50" fill="none" stroke="#ffd894" stroke-width="3"/>`,
    doc: `<rect x="115" y="15" width="70" height="95" rx="8" fill="rgba(233,180,92,.12)" stroke="#e9b45c" stroke-width="2"/>${[35, 50, 65, 80].map((y, i) => `<rect x="127" y="${y}" width="${46 - i * 6}" height="5" rx="2" fill="#e9b45c">${a('width', 46 - i * 6, 20, (2 + i * 0.3) + 's')}</rect>`).join('')}<circle cx="200" cy="100" r="18" fill="#1a1612" stroke="#ffd894" stroke-width="3"/><text x="200" y="107" text-anchor="middle" fill="#ffd894" font-size="18" font-weight="800">%</text>`,
    alerta: `<path d="M150 18l62 104H88z" fill="rgba(238,143,125,.12)" stroke="#ee8f7d" stroke-width="3">${a('stroke-width', 3, 7, '1.4s')}</path><rect x="146" y="52" width="8" height="36" rx="4" fill="#ffd9d0"/><circle cx="150" cy="102" r="5" fill="#ffd9d0"/>`,
    celular: `<rect x="120" y="10" width="60" height="120" rx="12" fill="#15110d" stroke="#e9b45c" stroke-width="2"/><rect x="130" y="28" width="40" height="40" rx="6" fill="rgba(233,180,92,.15)"/><polyline points="132,60 142,50 152,56 168,36" fill="none" stroke="#ffd894" stroke-width="3"/><rect x="130" y="78" width="40" height="10" rx="5" fill="url(#ba)">${a('opacity', 1, 0.4, '1.6s')}</rect><rect x="130" y="94" width="28" height="6" rx="3" fill="#6e6253"/>`,
    cesta: `${moeda(110, 70, 20)}${moeda(150, 60, 24, '.3s')}${moeda(192, 72, 18, '.6s')}<path d="M80 80h140l-14 40H94z" fill="rgba(233,180,92,.15)" stroke="#e9b45c" stroke-width="2"/>`,
    casa: `<path d="M150 22l62 48v54H88V70z" fill="rgba(233,180,92,.12)" stroke="#e9b45c" stroke-width="3"/><rect x="138" y="88" width="24" height="36" fill="#e9b45c"/>${moeda(220, 40, 12)}${moeda(80, 46, 10, '.5s')}`
  };
  return `<svg ${W} aria-hidden="true">${defs}${T[tipo] || T.crescer}</svg>`;
}
const MODULOS = [
  { id: 'investir', titulo: 'O que é investir', ilu: 'crescer', resumo: 'Fazer o dinheiro trabalhar por você.',
    txt: ['Investir é emprestar ou aplicar o seu dinheiro em algo que devolve mais do que você colocou: um banco, o governo, uma empresa ou um imóvel. Em troca de "abrir mão" do dinheiro por um tempo, você recebe juros, aluguéis ou lucros.', 'Guardar na gaveta ou na conta-corrente não é investir: a inflação come o valor aos poucos. Investir também não é apostar. Aposta depende de sorte; investimento depende de tempo, método e paciência.'],
    ex: 'R$ 200 por mês guardados na gaveta viram <b>R$ 24.000</b> em 10 anos. Investidos a 10% ao ano, viram cerca de <b>R$ 41.000</b>. A diferença são os juros trabalhando.',
    quiz: [['Qual destes é investir?', ['Deixar o dinheiro parado na conta-corrente', 'Comprar um título do Tesouro que paga juros', 'Jogar na loteria toda semana'], 1, 'O título do Tesouro devolve o dinheiro com juros. Conta parada perde para a inflação e loteria é aposta.'],
      ['O que mais ajuda um investimento a crescer?', ['Tempo e constância', 'Sorte', 'Trocar de investimento todo dia'], 0, 'Tempo e aportes constantes são o motor. Ficar trocando costuma gerar custo e prejuízo.']] },
  { id: 'juros', titulo: 'Juros compostos', ilu: 'bola', resumo: 'Juros sobre juros: a bola de neve.',
    txt: ['Nos juros compostos, o rendimento de cada mês entra na conta e passa a render também. É juros sobre juros. No começo parece devagar; com os anos, a curva dispara.', 'Por isso começar cedo vale mais que começar com muito. Quem começa 10 anos antes, com pouco, muitas vezes chega mais longe que quem começa tarde com muito.'],
    ex: 'R$ 10.000 a 1% ao mês: no 1º mês rendem R$ 100. No 60º mês, o mesmo 1% já rende cerca de <b>R$ 180</b> por mês, porque a base cresceu. Em 5 anos, R$ 10.000 viram cerca de <b>R$ 18.170</b>.',
    quiz: [['O que são juros compostos?', ['Juros só sobre o valor inicial', 'Juros sobre o valor inicial mais os juros já ganhos', 'Uma taxa do banco'], 1, 'É juros sobre juros: o rendimento passa a render também.'],
      ['Duas pessoas investem a mesma taxa. Quem tende a acumular mais?', ['Quem começou antes', 'Quem confere o saldo todo dia', 'Quem começou depois'], 0, 'Tempo é o ingrediente principal dos juros compostos.']] },
  { id: 'inflacao', titulo: 'Inflação', ilu: 'inflacao', resumo: 'O ladrão silencioso do seu dinheiro.',
    txt: ['Inflação é a subida geral dos preços. Se a inflação do ano foi 5%, aquilo que custava R$ 100 passou a custar R$ 105. O mesmo dinheiro compra menos.', 'O índice oficial é o IPCA, do IBGE. Um investimento só faz você ficar mais rico de verdade se render MAIS que a inflação. A diferença se chama juro real.'],
    ex: 'Com inflação de 4,8% ao ano, R$ 1.000 parados compram, depois de 10 anos, o que hoje custa cerca de <b>R$ 625</b>. Você "perdeu" R$ 375 sem gastar nada.',
    quiz: [['Se a inflação foi 5% e seu investimento rendeu 3%, você…', ['Ficou mais rico', 'Perdeu poder de compra', 'Empatou'], 1, 'Rendeu menos que a subida dos preços, então compra menos que antes.'],
      ['Qual é o índice oficial de inflação no Brasil?', ['Ibovespa', 'IPCA', 'Selic'], 1, 'IPCA, calculado pelo IBGE. Ibovespa é da bolsa e Selic é a taxa de juros.']] },
  { id: 'reserva', titulo: 'Reserva de emergência', ilu: 'escudo', resumo: 'O primeiro investimento de todos.',
    txt: ['A reserva de emergência é um dinheiro guardado para imprevistos: perda de emprego, doença, conserto do carro. Ela evita que você pegue empréstimo caro ou venda investimentos no pior momento.', 'O tamanho ideal é de 3 a 6 meses do seu custo de vida (12 se a renda é instável, como autônomos). Precisa estar em algo seguro e que você consiga sacar no mesmo dia, como Tesouro Selic ou CDB de liquidez diária de banco sólido.'],
    ex: 'Custo de vida de R$ 3.000 por mês: reserva de <b>R$ 9.000 a R$ 18.000</b>. Juntando R$ 500 por mês, você chega aos R$ 9.000 em cerca de 1 ano e meio, já com os juros ajudando.',
    quiz: [['Onde é um bom lugar para a reserva de emergência?', ['Ações de uma empresa promissora', 'Tesouro Selic ou CDB com liquidez diária', 'Criptomoedas'], 1, 'A reserva precisa de segurança e resgate rápido. Ações e cripto oscilam muito.'],
      ['Qual o tamanho recomendado da reserva?', ['Um salário', '3 a 6 meses do custo de vida', 'Não precisa ter'], 1, 'De 3 a 6 meses do que você gasta; mais se a renda varia.']] },
  { id: 'rendafixa', titulo: 'Renda fixa: Tesouro, CDB, LCI e LCA', ilu: 'banco', resumo: 'Emprestar dinheiro e saber a regra do jogo.',
    txt: ['Na renda fixa você empresta dinheiro e já sabe, desde o início, a regra de quanto vai receber. No Tesouro Direto, quem pega emprestado é o governo federal. No CDB, um banco. LCI e LCA também são de bancos, mas o dinheiro vai para o setor imobiliário e o agronegócio, e por isso são isentas de imposto de renda para pessoa física.', 'Existem 3 tipos de regra: pós-fixado (acompanha a Selic/CDI), prefixado (taxa fixa combinada hoje) e híbrido (inflação + um juro fixo, como o Tesouro IPCA+).'],
    ex: 'R$ 5.000 num CDB de 100% do CDI, com o CDI a 13,65% ao ano, rendem cerca de <b>R$ 682</b> brutos em 1 ano. Uma LCI que pague 90% do CDI renderia cerca de R$ 614, mas sem imposto: pode sair melhor que o CDB depois do IR.',
    quiz: [['Quem pega o dinheiro emprestado no Tesouro Direto?', ['Um banco', 'O governo federal', 'Uma empresa da bolsa'], 1, 'O Tesouro Direto são títulos da dívida do governo federal.'],
      ['Qual destes é isento de imposto de renda para pessoa física?', ['CDB', 'LCI e LCA', 'Tesouro IPCA+'], 1, 'LCI e LCA são isentas de IR para pessoa física. CDB e Tesouro pagam IR.']] },
  { id: 'fgc', titulo: 'FGC: a rede de proteção', ilu: 'escudo', resumo: 'Se o banco quebrar, quem devolve?',
    txt: ['O FGC (Fundo Garantidor de Créditos) devolve o seu dinheiro se um banco ou financeira quebrar. Ele cobre CDB, LCI, LCA, LC e poupança até R$ 250 mil por CPF por instituição, com limite total de R$ 1 milhão a cada 4 anos.', 'O Tesouro Direto não tem FGC porque o devedor é o próprio governo, considerado o pagador mais seguro do país. Ações, fundos e FIIs não têm FGC: o risco ali é de mercado.'],
    ex: 'Você tem <b>R$ 300 mil</b> em CDB de um único banco que quebrou: o FGC devolve até <b>R$ 250 mil</b>. Dividindo entre dois bancos, ficaria todo coberto.',
    quiz: [['O FGC cobre até quanto por CPF em cada instituição?', ['R$ 50 mil', 'R$ 250 mil', 'Sem limite'], 1, 'R$ 250 mil por CPF por instituição, com teto global de R$ 1 milhão a cada 4 anos.'],
      ['Qual destes NÃO tem garantia do FGC?', ['CDB', 'Poupança', 'Ações'], 2, 'Ações não têm FGC: você é sócio da empresa e corre o risco dela.']] },
  { id: 'acoes', titulo: 'Ações', ilu: 'predio', resumo: 'Virar sócio de uma empresa.',
    txt: ['Ação é um pedacinho de uma empresa. Ao comprar, você vira sócio: ganha quando ela cresce e lucra (a ação tende a valorizar e pode pagar dividendos) e perde quando ela vai mal.', 'O preço muda a cada segundo na bolsa (B3), de acordo com o que as pessoas acham que a empresa vale. No curto prazo é quase imprevisível; no longo prazo, empresas boas tendem a crescer. Por isso ação é para dinheiro que você não vai precisar por anos.'],
    ex: 'Uma ação a <b>R$ 40</b>: com R$ 400 você compra 10 ações. Se a empresa vale 20% mais em alguns anos, elas passam a valer <b>R$ 480</b>. Se cai 20%, valem R$ 320.',
    quiz: [['Ao comprar uma ação, você…', ['Empresta dinheiro para a empresa', 'Vira sócio de uma parte da empresa', 'Ganha um rendimento garantido'], 1, 'Ação é participação na empresa, sem rendimento garantido.'],
      ['Ações são mais indicadas para dinheiro de…', ['Curto prazo', 'Longo prazo', 'Emergência'], 1, 'Pelas oscilações, o ideal é longo prazo.']] },
  { id: 'fiis', titulo: 'Fundos imobiliários (FIIs)', ilu: 'casa', resumo: 'Ser "dono" de imóveis com pouco dinheiro.',
    txt: ['Um FII junta dinheiro de muita gente para ser dono de imóveis (shoppings, galpões, escritórios) ou de dívidas imobiliárias. As cotas são negociadas na bolsa, como ações.', 'A maioria distribui todo mês parte dos aluguéis ou juros recebidos, e esse rendimento é isento de imposto de renda para pessoa física (regra geral). A cota sobe e desce, e os rendimentos também podem cair, por exemplo se um inquilino sair.'],
    ex: 'Uma cota a <b>R$ 100</b> que paga <b>R$ 0,90</b> por mês: com 100 cotas (R$ 10.000) você recebe cerca de <b>R$ 90 por mês</b>, sem IR. O valor das cotas, porém, pode variar.',
    quiz: [['O que um FII costuma pagar todo mês?', ['Rendimentos de aluguéis ou juros imobiliários', 'Juros garantidos pelo FGC', 'Nada'], 0, 'Os rendimentos vêm dos aluguéis e juros. Não há FGC em FII.'],
      ['O rendimento mensal de FII para pessoa física, em regra, é…', ['Tributado em 15%', 'Isento de IR', 'Tributado em 22,5%'], 1, 'Em regra é isento; a venda das cotas com lucro paga 20%.']] },
  { id: 'etfs', titulo: 'ETFs: uma cesta pronta', ilu: 'cesta', resumo: 'Comprar o índice inteiro de uma vez.',
    txt: ['ETF é um fundo negociado na bolsa que copia um índice. Comprando uma cota, você leva um pedacinho de dezenas ou centenas de empresas de uma vez.', 'Exemplos: um ETF que copia o Ibovespa (as maiores empresas do Brasil) ou o S&P 500 (as 500 maiores dos EUA, em reais). É um jeito simples e barato de diversificar.'],
    ex: 'Com cerca de <b>R$ 160</b> você compra 1 cota de um ETF de Ibovespa e passa a ter um pedaço de quase 90 empresas, em vez de apostar numa só.',
    quiz: [['O que um ETF faz?', ['Copia um índice, como o Ibovespa', 'Garante rendimento fixo', 'Investe só em uma empresa'], 0, 'O ETF replica um índice, trazendo várias empresas numa cota.'],
      ['Qual a vantagem principal do ETF para iniciantes?', ['Diversificação simples', 'Não oscila', 'Tem FGC'], 0, 'Diversifica com uma compra só. Ele oscila e não tem FGC.']] },
  { id: 'dividendos', titulo: 'Dividendos', ilu: 'bola', resumo: 'A parte do lucro que cai na conta.',
    txt: ['Dividendos são a parte do lucro que a empresa distribui aos sócios. Quem tem a ação na data certa recebe em dinheiro, na conta da corretora. Hoje, dividendos de ações são isentos de IR para pessoa física (os juros sobre capital próprio, JCP, pagam 15%).', 'Muita gente constrói renda passiva reinvestindo os dividendos: compra mais ações, que pagam mais dividendos, e assim por diante. Cuidado: uma empresa pode cortar dividendos se o lucro cair.'],
    ex: 'Ação a <b>R$ 30</b> que paga <b>R$ 2,40</b> por ano (8% de "dividend yield"): 500 ações (R$ 15.000) rendem cerca de <b>R$ 1.200 por ano</b>.',
    quiz: [['O que são dividendos?', ['Um empréstimo da empresa', 'Parte do lucro distribuída aos sócios', 'Uma taxa da corretora'], 1, 'É a fatia do lucro paga aos acionistas.'],
      ['Uma empresa sempre paga o mesmo dividendo?', ['Sim, é garantido', 'Não, depende do lucro', 'Só em dezembro'], 1, 'Depende dos resultados; pode subir, cair ou ser suspenso.']] },
  { id: 'risco', titulo: 'Risco e diversificação', ilu: 'pizza', resumo: 'Não colocar todos os ovos na mesma cesta.',
    txt: ['Todo investimento tem risco: de mercado (o preço cair), de crédito (quem pegou o dinheiro não pagar) e de liquidez (não conseguir vender rápido). Maior retorno quase sempre vem com mais risco.', 'Diversificar é espalhar o dinheiro entre tipos diferentes de investimento. Quando um vai mal, outro segura. Ninguém acerta sempre; a diversificação protege você dos seus próprios erros.'],
    ex: '<b>R$ 10.000</b> numa única ação que cai 50% viram R$ 5.000. Divididos em 5 partes iguais, se uma cai 50% e as outras ficam paradas, você termina com <b>R$ 9.000</b>.',
    quiz: [['Diversificar serve para…', ['Garantir lucro', 'Reduzir o estrago quando algo vai mal', 'Pagar menos imposto'], 1, 'Diversificar reduz o impacto de um erro, não garante lucro.'],
      ['Um investimento promete retorno alto e sem risco. Isso é…', ['Normal', 'Sinal de alerta', 'Obrigatório por lei'], 1, 'Retorno alto sem risco não existe. Desconfie.']] },
  { id: 'ir', titulo: 'Imposto de renda básico', ilu: 'doc', resumo: 'Quanto o leão leva de cada investimento.',
    txt: ['Renda fixa (CDB, Tesouro) segue a tabela regressiva: 22,5% sobre o lucro até 180 dias, 20% até 360, 17,5% até 720 e 15% acima de 2 anos. O banco desconta sozinho no resgate. Poupança, LCI, LCA e rendimentos de FII são isentos para pessoa física.', 'Ações: vendas de até R$ 20 mil por mês são isentas no swing trade (comprar e vender em dias diferentes); acima disso, 15% sobre o lucro, que você mesmo paga pelo DARF. Day trade paga 20% sempre. Todos os investimentos devem ser informados na declaração anual.'],
    ex: 'CDB resgatado depois de 3 anos com <b>R$ 2.000 de lucro</b>: IR de 15% = <b>R$ 300</b>, já descontado pelo banco. Você recebe R$ 1.700 de ganho líquido.',
    quiz: [['Qual a menor alíquota de IR da renda fixa?', ['22,5%', '15%, acima de 2 anos', 'Zero'], 1, 'A tabela regressiva cai até 15% após 720 dias.'],
      ['Qual destes é isento de IR para pessoa física?', ['Lucro de CDB', 'Rendimento da poupança', 'Lucro de day trade'], 1, 'Poupança é isenta. CDB e day trade pagam.']] },
  { id: 'trade', titulo: 'Trade x investimento', ilu: 'zigue', resumo: 'Por que o day trade faz a maioria perder.',
    txt: ['Investir é comprar algo bom e deixar o tempo trabalhar. Trade (especialmente o day trade, comprar e vender no mesmo dia) é tentar ganhar com as oscilações de minutos ou horas. É uma atividade profissional, de altíssimo risco.', 'Vídeos com "ganhei R$ 5 mil numa manhã" mostram só quem ganhou. As corretoras e professores de curso ganham com cada operação, ganhe você ou perca.'],
    ex: 'Operando todo dia, cada erro pequeno se repete centenas de vezes por ano. Um prejuízo médio de <b>R$ 30 por dia</b> vira cerca de <b>R$ 7.500</b> em um ano de pregões, fora custos e IR de 20%.',
    alerta: true,
    quiz: [['O que os estudos mostram sobre quem insiste no day trade?', ['A maioria ganha', 'A grande maioria perde dinheiro', 'Todo mundo empata'], 1, 'O estudo da FGV mostrou que 97% dos que insistiram mais de 300 dias perderam.'],
      ['Qual a diferença principal entre investir e fazer day trade?', ['Nenhuma', 'Investir aposta no tempo; day trade tenta lucrar com oscilações de curtíssimo prazo', 'Day trade é mais seguro'], 1, 'Investimento usa o tempo a seu favor; day trade luta contra o acaso todos os dias.']] },
  { id: 'corretora', titulo: 'Como abrir conta numa corretora', ilu: 'celular', resumo: 'O passo a passo, pelo celular.',
    txt: ['Corretora é a empresa que dá acesso à bolsa e ao Tesouro Direto. Muitas não cobram para abrir conta nem para investir no Tesouro. A abertura é pelo aplicativo, com documento com foto, comprovante de residência e selfie. Leva de minutos a 1 dia.', 'Confira se ela é autorizada: busque o nome no site da CVM e do Banco Central. Depois, transfira dinheiro de uma conta no SEU nome (por Pix ou TED) para a conta da corretora. Nunca mande dinheiro para conta de pessoa física, "assessor" ou terceiro.'],
    ex: 'Com <b>R$ 30 a R$ 200</b> você já faz o primeiro investimento no Tesouro Direto (o mínimo é 1% do valor do título, nunca menos de R$ 30). Ótimo para treinar.',
    quiz: [['Para onde você deve transferir o dinheiro para investir?', ['Para a conta de um assessor', 'Para a conta da corretora, a partir de conta no seu nome', 'Para quem prometer o maior retorno'], 1, 'Sempre de uma conta sua para a conta da corretora.'],
      ['Como conferir se a corretora é confiável?', ['Pelo número de seguidores', 'Consultando o cadastro na CVM e no Banco Central', 'Pelo anúncio'], 1, 'Instituições autorizadas aparecem nos sites da CVM e do Banco Central.']] },
  { id: 'golpes', titulo: 'Golpes comuns', ilu: 'alerta', resumo: 'Como não cair em pirâmide e falso assessor.',
    txt: ['Sinais de golpe: retorno garantido alto ("2% ao mês sem risco"), pressa ("só hoje"), ganho por indicar amigos (pirâmide), pedido de Pix para conta de pessoa física, "robô que nunca perde", perfil falso de famoso nas redes oferecendo investimento.', 'Outros clássicos: falso funcionário do banco pedindo senha ou código, link de "atualização cadastral", grupo de WhatsApp com "sinais" garantidos, e plataformas de forex/cripto sem registro no Brasil. Banco e corretora sérios nunca pedem a sua senha.'],
    ex: 'Prometeram <b>5% ao mês</b>? Isso é <b>80% ao ano</b>, seis vezes o CDI. Se fosse real, os bancos pegariam todo o dinheiro do mundo para aplicar nisso. Não é real.',
    quiz: [['Qual destes é sinal típico de golpe?', ['Rentabilidade garantida e muito acima do CDI', 'Título do Tesouro Direto', 'CDB com FGC'], 0, 'Retorno alto garantido é o principal sinal de fraude.'],
      ['Alguém do "banco" liga pedindo o código que chegou por SMS. Você…', ['Passa o código', 'Desliga e liga você mesmo para o número oficial', 'Passa só metade'], 1, 'Banco nunca pede código ou senha. Desligue e ligue no canal oficial.']] }
];
function renderModulos() {
  const feitas = store.get('aulas', []);
  $('#progAulas').style.width = (feitas.length / MODULOS.length * 100) + '%';
  $('#modulos').innerHTML = MODULOS.map((m, i) => `
    <button class="card modulo tilt-leve ${feitas.includes(m.id) ? 'ok' : ''}" data-mod="${m.id}" data-tip="Aula ${i + 1}: ${esc(m.titulo)}. ${esc(m.resumo)} Toque para abrir.">
      <div class="ilu">${ilu(m.ilu)}</div>
      <span class="n">Aula ${i + 1}</span>
      <h3>${esc(m.titulo)}</h3>
      <p>${esc(m.resumo)}</p>
    </button>`).join('');
  $$('#modulos .modulo').forEach(b => b.addEventListener('click', () => abrirAula(b.dataset.mod)));
}
function abrirAula(id) {
  const m = MODULOS.find(x => x.id === id), i = MODULOS.indexOf(m);
  const alertaFGV = m.alerta && D.mestres?.alertas?.length ? D.mestres.alertas[0] : null;
  const html = `
    <div class="aula">
      <span class="pill" style="justify-self:start">Aula ${i + 1} de ${MODULOS.length}</span>
      <h2 id="modalTitulo" style="font-size:28px">${esc(m.titulo)}</h2>
      <div class="ilu">${ilu(m.ilu)}</div>
      ${m.txt.map(t => `<p>${esc(t)}</p>`).join('')}
      <div class="exemplo" data-tip="Um exemplo com números em reais para fixar a ideia. Os valores são ilustrativos.">${m.ex}</div>
      ${alertaFGV ? `<div class="alerta-aula"><b>Dado real:</b> ${esc(alertaFGV.texto)} <br><small>Fonte: <a href="${esc(alertaFGV.link)}" target="_blank" rel="noopener">${esc(alertaFGV.fonte)}</a></small></div>` : ''}
      <h3 style="margin-top:6px">Teste rápido</h3>
      <div class="mini-quiz">${m.quiz.map(([p, ops, certa, exp], qi) => `
        <fieldset data-q="${qi}" data-certa="${certa}">
          <legend>${esc(p)}</legend>
          ${ops.map((o, oi) => `<button type="button" data-o="${oi}" data-tip="Toque para responder.">${esc(o)}</button>`).join('')}
          <p class="exp" hidden>${esc(exp)}</p>
        </fieldset>`).join('')}
      </div>
      <p class="sub" id="aulaStatus">Acerte as 2 perguntas para concluir a aula.</p>
      <div class="nav-q">
        ${i > 0 ? `<button class="btn" data-ir="${MODULOS[i - 1].id}" data-tip="Abre a aula anterior.">Aula anterior</button>` : '<span></span>'}
        ${i < MODULOS.length - 1 ? `<button class="btn ouro" data-ir="${MODULOS[i + 1].id}" data-tip="Abre a próxima aula.">Próxima aula</button>` : ''}
      </div>
    </div>`;
  abrirModal(html);
  const acertos = new Set();
  $$('#modalCorpo fieldset').forEach(fs => {
    $$('button', fs).forEach(b => b.addEventListener('click', () => {
      const certa = +fs.dataset.certa, o = +b.dataset.o;
      $$('button', fs).forEach(x => x.classList.remove('certo', 'errado'));
      b.classList.add(o === certa ? 'certo' : 'errado');
      $('.exp', fs).hidden = false;
      if (o === certa) acertos.add(fs.dataset.q); else acertos.delete(fs.dataset.q);
      if (acertos.size === m.quiz.length) {
        const f = store.get('aulas', []);
        if (!f.includes(m.id)) { f.push(m.id); store.set('aulas', f); }
        $('#aulaStatus').innerHTML = '<b style="color:var(--alta)">Aula concluída!</b> Ela já conta no seu progresso.';
        renderModulos(); renderGauge();
      } else if (o !== certa) $('#aulaStatus').textContent = 'Quase. Leia a explicação e tente de novo.';
    }));
  });
  $$('#modalCorpo [data-ir]').forEach(b => b.addEventListener('click', () => abrirAula(b.dataset.ir)));
}
function abrirModal(html) {
  $('#modalCorpo').innerHTML = html;
  $('#modal').hidden = false;
  $('.modal-caixa').scrollTop = 0;
  document.body.style.overflow = 'hidden';
  $('#modalFechar').focus();
}
function fecharModal() { $('#modal').hidden = true; document.body.style.overflow = ''; esconderBalao(); }
$('#modalFechar').addEventListener('click', fecharModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') fecharModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) fecharModal(); });

/* ---------- 12. MERCADO ---------- */
const NOMES = {
  BOVA11: 'ETF que copia o Ibovespa', IVVB11: 'ETF que copia o S&P 500 (EUA), em reais', SMAL11: 'ETF de empresas menores (small caps)',
  PETR4: 'Petrobras (petróleo)', VALE3: 'Vale (minério de ferro)', ITUB4: 'Itaú Unibanco (banco)', BBAS3: 'Banco do Brasil (banco)',
  WEGE3: 'WEG (motores e energia)', TAEE11: 'Taesa (transmissão de energia)', EGIE3: 'Engie Brasil (geração de energia)',
  BBSE3: 'BB Seguridade (seguros)', ABEV3: 'Ambev (bebidas)',
  MXRF11: 'Maxi Renda: dívidas imobiliárias (papel)', HGLG11: 'CSHG Logística: galpões', KNRI11: 'Kinea Renda: escritórios e galpões',
  XPML11: 'XP Malls: shoppings', VISC11: 'Vinci Shopping Centers', KNCR11: 'Kinea Rendimentos: dívidas imobiliárias (papel)', BTLG11: 'BTG Logística: galpões'
};
const COLS_ACOES = [
  ['Ativo', 'Código na bolsa (ticker). Final 3 = ação ordinária (vota), 4 = preferencial (prioridade nos dividendos), 11 = unit ou ETF/fundo.'],
  ['Preço', 'Último preço de 1 ação ou cota, em reais.', 'n'],
  ['Dia', 'Quanto o preço mudou hoje, em relação ao fechamento de ontem.', 'n'],
  ['Mês', 'Variação nos últimos 21 pregões (cerca de 1 mês).', 'n'],
  ['12 meses', 'Variação no último ano. Não inclui dividendos.', 'n'],
  ['IFR', 'Índice de Força Relativa (0 a 100): mede se o preço subiu ou caiu "rápido demais" nos últimos 14 dias. Acima de 70 dizem "esticado", abaixo de 30 "muito vendido". É só um termômetro, não um sinal para comprar.', 'n'],
  ['Tendência', 'Compara o preço com as médias de 50 e 200 dias. "Alta" quando o preço está acima das médias. Tendência passada não garante o futuro.'],
  ['Giro diário', 'Média de dinheiro negociado por dia no último mês. Quanto maior, mais fácil comprar e vender (liquidez).', 'n']
];
const COLS_FIIS = [
  ['Fundo', 'Código do fundo imobiliário na bolsa. Todo FII termina em 11.'],
  ['Cota', 'Preço de 1 cota do fundo, em reais.', 'n'],
  ['Último rendimento', 'Quanto o fundo pagou por cota no último mês, e quando.', 'n'],
  ['DY 12m', 'Dividend Yield: soma dos rendimentos dos últimos 12 meses dividida pelo preço da cota. Mostra quanto o fundo "pagou de aluguel" em %. Rendimento passado não garante o futuro.', 'n'],
  ['P/VP', 'Preço sobre Valor Patrimonial. Abaixo de 1: a cota custa menos que o valor dos imóveis/dívidas do fundo no balanço. Pode ser desconto ou sinal de problema.', 'n'],
  ['Cota 12m', 'Quanto o preço da cota mudou em 12 meses, sem contar os rendimentos pagos.', 'n']
];
let abaMercado = 'acoes', ativoSel = null;
function cabecalho(cols) { return `<thead><tr>${cols.map(([n, t, c]) => `<th class="${c || ''}" data-tip="${esc(t)}">${esc(n)}</th>`).join('')}</tr></thead>`; }
function renderMercado() {
  const p = $('#painelMercado');
  $$('.abas:not(.modo) .aba').forEach(b => b.classList.toggle('on', b.dataset.aba === abaMercado));
  $('#detalheAtivo').hidden = true;
  if (abaMercado === 'acoes') {
    p.innerHTML = `<div class="card tabela-wrap"><table class="stack">${cabecalho(COLS_ACOES)}<tbody>${D.acoes.map(a => `
      <tr data-tk="${esc(a.ticker)}" tabindex="0" data-tip="Toque para ver o gráfico e os detalhes de ${esc(a.ticker)}.">
        <td class="tk"><b>${esc(a.ticker)}</b><small>${esc(NOMES[a.ticker] || '')}</small></td>
        <td class="n">${brl(a.preco)}</td>
        <td class="n ${cls(a.var_dia)}">${sinal(a.var_dia)}</td>
        <td class="n ${cls(a.var_mes)}">${sinal(a.var_mes)}</td>
        <td class="n ${cls(a.var_12m)}">${sinal(a.var_12m)}</td>
        <td class="n">${nf(a.rsi14, 0)}</td>
        <td><span class="tend ${a.tendencia === 'alta' ? 'alta' : a.tendencia === 'baixa' ? 'baixa' : ''}">${esc(a.tendencia)}</span></td>
        <td class="n">${brlCurto(a.vol_financeiro_medio_21d)}</td>
      </tr>`).join('')}</tbody></table></div>`;
  } else if (abaMercado === 'fiis') {
    p.innerHTML = `<div class="card tabela-wrap"><table class="stack">${cabecalho(COLS_FIIS)}<tbody>${D.fiis.map(f => `
      <tr data-tk="${esc(f.ticker)}" tabindex="0" data-tip="Toque para ver detalhes de ${esc(f.ticker)}.">
        <td class="tk"><b>${esc(f.ticker)}</b><small>${esc(NOMES[f.ticker] || '')}</small></td>
        <td class="n">${brl(f.preco)}</td>
        <td class="n">${brl(f.ultimo_rendimento, 3)} <small style="color:var(--dim)">${esc((f.data_ultimo || '').slice(0, 5))}</small></td>
        <td class="n">${pct(f.dy_12m, 1)}</td>
        <td class="n">${nf(f.pvp, 2)}</td>
        <td class="n ${cls(f.var_12m_cota)}">${sinal(f.var_12m_cota)}</td>
      </tr>`).join('')}</tbody></table></div>
      <p class="nota">DY alto não é sinônimo de fundo bom: se a cota caiu muito, o DY "sobe" na conta. Fundos de papel (dívidas) costumam pagar mais quando os juros estão altos.</p>`;
  } else renderTesouro(p);
  // rótulos das células para a tabela empilhada do celular
  $$('#painelMercado table.stack').forEach(t => {
    const cab = $$('thead th', t).map(th => th.textContent);
    $$('tbody tr', t).forEach(tr => [...tr.cells].forEach((c, i) => { c.dataset.l = cab[i] || ''; }));
  });
  $$('#painelMercado tbody tr[data-tk]').forEach(tr => {
    const abrir = () => mostrarAtivo(tr.dataset.tk, tr);
    tr.addEventListener('click', abrir);
    tr.addEventListener('keydown', e => { if (e.key === 'Enter') abrir(); });
  });
}
function mostrarAtivo(tk, tr) {
  $$('#painelMercado tr.sel').forEach(x => x.classList.remove('sel'));
  tr.classList.add('sel');
  const a = D.acoes.find(x => x.ticker === tk), f = D.fiis.find(x => x.ticker === tk), h = D.hist[tk];
  const box = $('#detalheAtivo');
  box.hidden = false;
  let stats = '';
  if (a) {
    const pos = Math.max(0, Math.min(100, (a.preco - a.min_52s) / (a.max_52s - a.min_52s) * 100));
    stats = `
      <div data-tip="Onde o preço de hoje está entre o menor e o maior preço das últimas 52 semanas (1 ano).">
        <div class="faixa52"><i style="left:${pos}%"></i></div>
        <div class="faixa52-rot"><span>Mínima 1 ano ${brl(a.min_52s)}</span><span>Máxima 1 ano ${brl(a.max_52s)}</span></div>
      </div>
      <div class="stats">
        <div class="stat" data-tip="Média dos preços de fechamento dos últimos 50 pregões. Mostra a direção de médio prazo."><span>Média 50 dias</span><b>${brl(a.mm50)}</b></div>
        <div class="stat" data-tip="Média dos últimos 200 pregões: a tendência de longo prazo."><span>Média 200 dias</span><b>${brl(a.mm200)}</b></div>
        <div class="stat" data-tip="Quanto o ativo foi melhor (+) ou pior (−) que o Ibovespa em 12 meses, em pontos percentuais."><span>vs Ibovespa 12m</span><b class="${cls(a.vs_ibov_12m)}">${sinal(a.vs_ibov_12m)}</b></div>
      </div>`;
  } else if (f) {
    stats = `<div class="stats">
      <div class="stat" data-tip="Soma de tudo o que o fundo pagou por cota nos últimos 12 meses."><span>Rendimentos 12m</span><b>${brl(f.rendimentos_12m)}</b></div>
      <div class="stat" data-tip="Se o último rendimento se repetisse por 12 meses, quanto daria sobre o preço atual."><span>Último anualizado</span><b>${pct(f.dy_ultimo_anualizado, 1)}</b></div>
      <div class="stat" data-tip="Em quantos dos últimos 12 meses o fundo pagou rendimento."><span>Pagamentos 12m</span><b>${esc(f.pagamentos_12m)}</b></div>
      <div class="stat" data-tip="Dinheiro negociado por dia, em média, no último mês."><span>Giro diário</span><b>${brlCurto(f.giro_medio_21d)}</b></div>
      <div class="stat" data-tip="Exemplo: quanto 100 cotas teriam rendido em 12 meses, sem IR (regra geral para pessoa física)."><span>100 cotas renderam</span><b>${brl(f.rendimentos_12m * 100, 0)}</b></div>
    </div>`;
  }
  box.innerHTML = `
    <div class="card-top"><h2>${esc(tk)} <small class="sub" style="font-family:var(--fonte)">${esc(NOMES[tk] || '')}</small></h2>
      <button class="btn peq" id="fecharAtivo" data-tip="Fecha o painel deste ativo.">Fechar</button></div>
    ${h ? '<div class="grafico" id="graficoAtivo"></div><p class="nota">Fechamento semanal no último ano (Yahoo Finance).</p>'
       : `<p class="sub">Sem gráfico para ${esc(tk)}: o histórico foi coletado só para os ativos mais conhecidos (Ibovespa, BOVA11, IVVB11, PETR4, VALE3, ITUB4, WEGE3, TAEE11, BBAS3, MXRF11, HGLG11). Rodando o build.py com --atualizar, ele passa a baixar o histórico de todos.</p>`}
    ${stats}`;
  if (h) graficoLinhas($('#graficoAtivo'), [{ nome: tk, cor: '#ffc970', pts: h }], { id: 'at', fmtX: fmtSemana, fmtY: y => 'R$ ' + nf(y, 2), rotulo: 'Histórico de ' + tk });
  $('#fecharAtivo').addEventListener('click', () => { box.hidden = true; tr.classList.remove('sel'); });
  box.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'nearest' });
}
const TESOURO_INFO = [
  ['Tesouro Selic', 'Para a reserva de emergência e o curto prazo. Acompanha a Selic, quase não oscila e pode ser resgatado em qualquer dia útil.', 'Selic'],
  ['Tesouro Prefixado', 'Taxa fixa combinada hoje: você sabe exatamente quanto terá no vencimento. Se vender antes, o valor pode ser maior ou menor.', 'pre'],
  ['Tesouro Prefixado com Juros Semestrais', 'Igual ao prefixado, mas paga os juros a cada 6 meses, para quem quer receber renda no caminho.', 'pre'],
  ['Tesouro IPCA+', 'Protege da inflação e ainda paga um juro fixo por cima. Bom para objetivos longos, como aposentadoria. Oscila se vendido antes do vencimento.', 'IPCA'],
  ['Tesouro IPCA+ com Juros Semestrais', 'Inflação mais juro fixo, pagando juros a cada 6 meses. Para quem quer renda periódica protegida da inflação.', 'IPCA'],
  ['Tesouro Renda+ Aposentadoria Extra', 'Feito para a aposentadoria: você junta até a data escolhida e depois recebe uma renda mensal por 20 anos, corrigida pela inflação.', 'IPCA'],
  ['Tesouro Educa+', 'Para pagar a faculdade: junta até a data escolhida e depois paga uma renda mensal por 5 anos, corrigida pela inflação.', 'IPCA'],
  ['Tesouro IGPM+ com Juros Semestrais', 'Corrigido pelo IGP-M (outro índice de inflação) mais juro fixo, com juros semestrais.', 'IGPM']
];
function taxaTitulo(idx, t) {
  if (idx === 'Selic') return 'Selic + ' + pct(t, 4).replace(/0+%$/, '%').replace(/,%$/, '%');
  if (idx === 'IPCA') return 'IPCA + ' + pct(t);
  if (idx === 'IGPM') return 'IGP-M + ' + pct(t);
  return pct(t) + ' a.a.';
}
function renderTesouro(p) {
  const tit = (D.tes?.titulos || []).filter(t => t.pu_compra != null);
  const fora = (D.tes?.titulos || []).length - tit.length;
  p.innerHTML = `<div class="tesouro-grade">${TESOURO_INFO.map(([nome, serve, idx]) => {
    const lista = tit.filter(t => t.titulo === nome).sort((a, b) => dataBR(a.vencimento) - dataBR(b.vencimento));
    if (!lista.length) return '';
    return `<article class="card tes" data-tip="${esc(nome)}: ${esc(serve)}">
      <h3>${esc(nome)}</h3><p class="serve">${esc(serve)}</p>
      <div class="tabela-wrap"><table>
        <thead><tr>
          <th data-tip="Data em que o governo devolve o dinheiro (ou começa a pagar a renda, no Renda+ e Educa+).">Vencimento</th>
          <th class="n" data-tip="Taxa que você garante se comprar hoje e ficar até o vencimento.">Taxa</th>
          <th class="n" data-tip="Preço de 1 título inteiro hoje (PU = preço unitário). Você pode comprar frações.">Preço</th>
          <th class="n" data-tip="Investimento mínimo aproximado: 1% do preço do título, respeitando o mínimo de R$ 30.">Mínimo</th>
        </tr></thead>
        <tbody>${lista.map(t => `<tr><td>${esc(t.vencimento)}</td><td class="n">${esc(taxaTitulo(idx, t.taxa_compra))}</td><td class="n">${brl(t.pu_compra)}</td><td class="n">${brl(Math.max(30, Math.ceil(t.pu_compra * 0.01 * 100) / 100))}</td></tr>`).join('')}</tbody>
      </table></div></article>`;
  }).join('')}</div>
  <p class="nota">Só títulos à venda hoje${fora ? ` (${fora} fora de venda foram ocultados)` : ''}. Taxas de compra do dia ${esc(D.tes?.data_base || '')}, Tesouro Transparente. A B3 cobra 0,20% ao ano de custódia sobre o que passar de R$ 10 mil (o Tesouro Selic é isento até R$ 10 mil).</p>`;
}
$$('.abas:not(.modo) .aba').forEach(b => b.addEventListener('click', () => { abaMercado = b.dataset.aba; renderMercado(); }));

/* ---------- 13. SIMULADOR ---------- */
const CORES_SIM = { poup: '#9a8a76', cdi: '#ffc970', ipca: '#ff9b2f' };
function aliquotaIR(meses) { const d = meses * 30; return d <= 180 ? 0.225 : d <= 360 ? 0.2 : d <= 720 ? 0.175 : 0.15; }
function simular() {
  if (!D.ind) return;
  const ini = Math.max(0, +$('#simInicial').value || 0), mes = Math.max(0, +$('#simMensal').value || 0);
  const anos = +$('#simPrazo').value, pctCdi = +$('#simPct').value / 100, n = anos * 12;
  $('#simPrazoTxt').textContent = anos + (anos === 1 ? ' ano' : ' anos');
  $('#simPctTxt').textContent = Math.round(pctCdi * 100) + '%';
  const ipca = D.ind.ipca_12m / 100, selic = D.ind.selic_meta_aa / 100;
  const poupMes = selic > 0.085 ? 0.005 : Math.pow(1 + selic * 0.7, 1 / 12) - 1;
  const cdiMes = Math.pow(1 + D.ind.cdi_aa / 100 * pctCdi, 1 / 12) - 1;
  // Tesouro IPCA+ (sem juros semestrais) com vencimento mais próximo do fim do prazo
  const fimAno = new Date().getFullYear() + anos;
  const ipcas = (D.tes?.titulos || []).filter(t => t.titulo === 'Tesouro IPCA+' && t.pu_compra != null);
  const tIpca = ipcas.sort((a, b) => Math.abs(dataBR(a.vencimento).getFullYear() - fimAno) - Math.abs(dataBR(b.vencimento).getFullYear() - fimAno))[0];
  const real = tIpca ? tIpca.taxa_compra / 100 : 0.07;
  const ipcaMes = Math.pow((1 + real) * (1 + ipca), 1 / 12) - 1;
  const ops = [
    { k: 'poup', nome: 'Poupança', tx: poupMes, ir: false },
    { k: 'cdi', nome: `CDB ${Math.round(pctCdi * 100)}% do CDI`, tx: cdiMes, ir: true },
    { k: 'ipca', nome: 'Tesouro IPCA+', tx: ipcaMes, ir: true }
  ];
  ops.forEach(o => {
    let v = ini; const pts = [[0, v]];
    for (let i = 1; i <= n; i++) { v = v * (1 + o.tx) + mes; pts.push([i, v]); }
    o.pts = pts; o.bruto = v; o.investido = ini + mes * n;
    const juros = v - o.investido;
    o.imposto = o.ir && juros > 0 ? juros * aliquotaIR(n) : 0; // aproximação: alíquota do prazo total sobre todo o lucro
    o.liquido = v - o.imposto; o.real = o.liquido / Math.pow(1 + ipca, anos);
  });
  $('#simTaxas').innerHTML = `
    <span data-tip="Com a Selic acima de 8,5%, a poupança rende 0,5% ao mês mais a TR (Taxa Referencial). Aqui consideramos TR zero, por isso o número real pode ser um pouco maior.">Poupança: <b>0,5% ao mês + TR</b> (≈ ${pct((Math.pow(1 + poupMes, 12) - 1) * 100)} ao ano)</span>
    <span data-tip="Taxa do CDI de hoje, vezes o percentual escolhido. Supõe que o CDI fique igual durante todo o prazo, o que não acontece na vida real.">CDI hoje: <b>${pct(D.ind.cdi_aa)} ao ano</b></span>
    <span data-tip="Juro real do título IPCA+ com vencimento mais próximo do fim do seu prazo, somado à inflação dos últimos 12 meses (supondo que ela se repita).">Tesouro IPCA+ ${tIpca ? esc(tIpca.vencimento.slice(-4)) : ''}: <b>IPCA + ${pct(real * 100)}</b> (IPCA ${pct(D.ind.ipca_12m)})</span>`;
  $('#simRes').innerHTML = ops.map(o => `
    <div class="res" data-tip="${esc(o.nome)}: valor final já descontado o imposto de renda. Abaixo, quanto isso vale em dinheiro de hoje, tirando a inflação.">
      <span><i style="background:${CORES_SIM[o.k]}"></i>${esc(o.nome)}</span>
      <b>${brl(o.liquido, 0)}</b>
      <small>vale ${brl(o.real, 0)} em dinheiro de hoje${o.imposto ? ` · IR ${brl(o.imposto, 0)}` : ' · isenta de IR'}</small>
    </div>`).join('');
  const passo = n > 120 ? 12 : n > 36 ? 3 : 1;
  const amostra = arr => arr.filter((p, i) => i % passo === 0 || i === arr.length - 1);
  graficoLinhas($('#graficoSim'), ops.map(o => ({ nome: o.nome, cor: CORES_SIM[o.k], pts: amostra(o.pts) })), {
    id: 'sim', area: true, zero: true, fmtY: (y, l) => l ? brl(y, 0) : brlCurto(y),
    fmtX: (m, i, l) => m < 12 ? (l ? m + ' meses' : m + 'm') : (l ? `${Math.floor(m / 12)} anos e ${m % 12} meses`.replace(' e 0 meses', '') : Math.floor(m / 12) + 'a'), rotulo: 'Evolução do dinheiro'
  });
  $('#simLeg').innerHTML = ops.map(o => `<span><i style="background:${CORES_SIM[o.k]}"></i>${esc(o.nome)}${o.ir ? " (antes do IR)" : ""}</span>`).join('');
  const maxV = Math.max(...ops.map(o => o.liquido));
  $('#simBarras').innerHTML = `<div class="barras-sim">${ops.map(o => {
    const seu = o.investido / maxV * 100, jur = Math.max(0, (o.liquido - o.investido) / maxV * 100);
    return `<div class="bs" data-tip="Parte cinza: o dinheiro que saiu do seu bolso (${brl(o.investido, 0)}). Parte dourada: os juros que o tempo trabalhou para você, já sem IR (${brl(o.liquido - o.investido, 0)}).">
      <span>${esc(o.nome)}</span>
      <div class="capsula"><i class="seu" style="width:${seu}%">${seu > 18 ? 'Seu ' + brlCurto(o.investido) : ''}</i><i class="jur" style="width:${jur}%">${jur > 14 ? 'Juros ' + brlCurto(o.liquido - o.investido) : ''}</i></div>
    </div>`;
  }).join('')}</div>`;
  $('#simNota').textContent = `Simulação educativa: supõe taxas constantes por ${anos} ${anos === 1 ? 'ano' : 'anos'}, o que nunca acontece. IR pela tabela regressiva (${(aliquotaIR(n) * 100).toLocaleString('pt-BR')}% neste prazo), aplicado sobre todo o lucro como aproximação; na prática cada aporte tem seu próprio prazo. Poupança é isenta. Não inclui a taxa de custódia da B3 (0,20% ao ano acima de R$ 10 mil no Tesouro) nem a marcação a mercado do IPCA+ se vendido antes do vencimento.`;
}
['simInicial', 'simMensal', 'simPrazo', 'simPct'].forEach(id => $('#' + id).addEventListener('input', () => { clearTimeout(simular.t); simular.t = setTimeout(simular, 120); }));
$('#formSim').addEventListener('submit', e => e.preventDefault());

/* ---------- 14. MESTRES ---------- */
function iniciais(nome) { const p = nome.replace(/\(.*?\)/g, '').trim().split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
function renderMestres() {
  const M = D.mestres;
  if (!M) { $('#mestres').innerHTML = '<p class="sub">O arquivo dados/mestres.json ainda não existe. Rode o build.py quando ele for gerado.</p>'; return; }
  const lista = Array.isArray(M) ? M : (M.mestres || []);
  $('#mestres').innerHTML = lista.map(m => `
    <article class="card mestre tilt-leve" data-tip="${esc(m.nome)}: ${esc(m.quem)} Os princípios são um resumo com nossas palavras; confira no canal oficial.">
      <div class="mestre-top"><span class="medalhao" aria-hidden="true">${esc(iniciais(m.nome))}</span><div><h3>${esc(m.nome)}</h3><p class="quem">${esc(m.quem)}</p></div></div>
      <ul>${(m.principios || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      <a class="btn peq" href="${esc(m.link)}" target="_blank" rel="noopener" data-tip="Abre o canal oficial fora daqui.">${esc(m.canal || 'Canal oficial')} ${ICO.link}</a>
    </article>`).join('');
  $('#trilha').innerHTML = (M.trilha || []).map(t => `<li data-tip="Passo em que quase todos os educadores concordam."><b>${esc(t.passo)}</b><span>${esc(t.texto)}</span></li>`).join('');
  $('#alertas').innerHTML = (M.alertas || []).map(a => `<div class="alerta" data-tip="Alerta baseado em fonte pública. Toque no link para ler a fonte."><p>${esc(a.texto)}</p><small>Fonte: <a href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.fonte)}</a></small></div>`).join('');
  $('#notaMestres').textContent = M.nota || '';
}

/* ---------- 15. IMÓVEIS + MAPA ---------- */
const UFS = { AC: ['Acre', -9.0, -70.5], AL: ['Alagoas', -9.6, -36.6], AP: ['Amapá', 1.4, -51.8], AM: ['Amazonas', -4.2, -64.6], BA: ['Bahia', -12.6, -41.7],
  CE: ['Ceará', -5.2, -39.5], DF: ['Distrito Federal', -15.8, -47.9], ES: ['Espírito Santo', -19.6, -40.6], GO: ['Goiás', -15.9, -49.8], MA: ['Maranhão', -5.1, -45.3],
  MT: ['Mato Grosso', -12.9, -55.9], MS: ['Mato Grosso do Sul', -20.5, -54.8], MG: ['Minas Gerais', -18.5, -44.6], PA: ['Pará', -3.8, -52.5], PB: ['Paraíba', -7.1, -36.8],
  PR: ['Paraná', -24.6, -51.6], PE: ['Pernambuco', -8.4, -37.9], PI: ['Piauí', -7.4, -42.9], RJ: ['Rio de Janeiro', -22.3, -42.7], RN: ['Rio Grande do Norte', -5.8, -36.6],
  RS: ['Rio Grande do Sul', -29.7, -53.3], RO: ['Rondônia', -10.9, -62.8], RR: ['Roraima', 2.0, -61.4], SC: ['Santa Catarina', -27.3, -50.4], SP: ['São Paulo', -22.2, -48.7],
  SE: ['Sergipe', -10.6, -37.4], TO: ['Tocantins', -10.2, -48.3] };
const NOME_TIPO = { terreno: 'Terreno', casa: 'Casa', apartamento: 'Apartamento', leilao: 'Leilão', sala: 'Sala comercial', lote: 'Lote', sitio: 'Sítio', galpao: 'Galpão' };
const NOME_FONTE = { portal: 'Portal de imóveis', leilao: 'Leilão', imobiliaria: 'Imobiliária', marketplace: 'Marketplace', rede: 'Rede social', rede_social: 'Rede social', site: 'Site' };
let local = store.get('local', null), modoImovel = 'lista', mapa = null, camadaPinos = null, mapaFalhou = false;
function dataLeilao(im) { const m = /leil[aã]o[^0-9]{0,20}(\d{2}\/\d{2}\/\d{4})/i.exec(im.obs || '') || /(\d{2}\/\d{2}\/\d{4})/.exec(im.data_leilao || ''); return m ? dataBR(m[1]) : null; }
const ehAlerta = s => /conferir|checar|ocupa|d[eé]bito|n[aã]o informad|diverg|s[oó] o logo|cuidado|aten[cç][aã]o|alerta|edital|verificar/i.test(s || '');
function linksGeo(im) {
  const q = [im.bairro, im.cidade, im.uf].filter(Boolean).join(', ');
  const earth = im.lat != null ? `https://earth.google.com/web/@${im.lat},${im.lon},80a,1500d,35y,0h,0t,0r` : 'https://earth.google.com/web/search/' + encodeURIComponent(q);
  const maps = im.lat != null ? `https://www.google.com/maps/@${im.lat},${im.lon},17z/data=!3m1!1e3` : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  return `<div class="links-geo"><a href="${esc(earth)}" target="_blank" rel="noopener" data-tip="Abre o Google Earth em 3D, por satélite, na região do anúncio (fora daqui).">Ver no Google Earth</a><a href="${esc(maps)}" target="_blank" rel="noopener" data-tip="Abre o Google Maps em modo satélite na região do anúncio.">Google Maps satélite</a></div>`;
}
function linksBusca(l) {
  const cid = l.cidade || '', uf = (l.uf || '').toLowerCase(), cs = slug(cid), termo = [l.bairro, cid, l.uf].filter(Boolean).join(' ');
  const g = site => 'https://www.google.com/search?q=' + encodeURIComponent(`site:${site} imóveis à venda ${termo}`);
  const L = [
    ['OLX', `https://www.olx.com.br/imoveis/estado-${uf}?q=${encodeURIComponent([l.bairro, cid].filter(Boolean).join(' ') || 'imóveis')}`],
    ['ZAP Imóveis', cs ? `https://www.zapimoveis.com.br/venda/imoveis/${uf}+${cs}/` : `https://www.zapimoveis.com.br/venda/imoveis/${uf}/`],
    ['VivaReal', cs ? `https://www.vivareal.com.br/venda/${uf}/${cs}/` : `https://www.vivareal.com.br/venda/${uf}/`],
    ['Imovelweb', g('imovelweb.com.br')],
    ['Chaves na Mão', cs ? `https://www.chavesnamao.com.br/imoveis-a-venda/${uf}-${cs}/` : g('chavesnamao.com.br')],
    ['Leilões Caixa', 'https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis'],
    ['Portal Zuk', g('portalzuk.com.br')]
  ];
  return L.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" data-tip="Abre uma busca pronta no ${esc(n)} para ${esc(termo)} (fora daqui).${n === 'Leilões Caixa' ? ' No site da Caixa, escolha o estado e a cidade.' : ''}">${esc(n)} ${ICO.link}</a>`).join('');
}
function iniciarImoveis() {
  $('#lUf').innerHTML = '<option value="">Escolha o estado</option>' + Object.entries(UFS).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([k, v]) => `<option value="${k}">${esc(v[0])} (${k})</option>`).join('');
  const cidades = [...new Map(D.imoveis.map(i => [i.cidade + '|' + i.uf, i])).values()];
  $('#listaCidades').innerHTML = cidades.map(i => `<option value="${esc(i.cidade)}">${esc(i.cidade)} - ${esc(i.uf)}</option>`).join('');
  const tipos = [...new Set(D.imoveis.map(i => i.tipo))];
  $('#fTipo').innerHTML = '<option value="">Todos</option>' + tipos.map(t => `<option value="${esc(t)}">${esc(NOME_TIPO[t] || t)}</option>`).join('');
  const fontes = [...new Set(D.imoveis.map(i => i.tipo_fonte))];
  $('#fFonte').innerHTML = '<option value="">Todos</option>' + fontes.map(t => `<option value="${esc(t)}">${esc(NOME_FONTE[t] || t)}</option>`).join('');
  $('#lCidade').addEventListener('change', () => { // escolher cidade da lista preenche a UF
    const c = cidades.find(i => semAcento(i.cidade) === semAcento($('#lCidade').value));
    if (c && !$('#lUf').value) $('#lUf').value = c.uf;
  });
  $('#formLocal').addEventListener('submit', e => {
    e.preventDefault();
    const uf = $('#lUf').value;
    let cidade = $('#lCidade').value.trim();
    if (!uf) { $('#lUf').focus(); $('#lUf').setCustomValidity('Escolha o estado para começar.'); $('#lUf').reportValidity(); return; }
    $('#lUf').setCustomValidity('');
    local = { uf, cidade, bairro: $('#lBairro').value.trim() };
    store.set('local', local);
    renderImoveis(true);
  });
  $('#lUf').addEventListener('change', () => $('#lUf').setCustomValidity(''));
  ['fTipo', 'fMax', 'fFonte', 'fOrdem'].forEach(id => $('#' + id).addEventListener('input', () => renderImoveis()));
  $$('.modo .aba').forEach(b => b.addEventListener('click', () => {
    modoImovel = b.dataset.modo;
    $$('.modo .aba').forEach(x => x.classList.toggle('on', x === b));
    renderImoveis();
  }));
  const datas = D.imoveis.map(i => dataBR(i.encontrado_em)).filter(Boolean).sort((a, b) => b - a);
  $('#avisoImoveis').textContent = `Anúncios de terceiros coletados em ${datas[0] ? datas[0].toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—'}; confira documentação (matrícula, IPTU, débitos) antes de qualquer negócio. Preços e disponibilidade mudam a qualquer momento. Localização no mapa é aproximada (pelo bairro).`;
  if (local) { $('#lUf').value = local.uf; $('#lCidade').value = local.cidade || ''; $('#lBairro').value = local.bairro || ''; renderImoveis(); }
}
function filtrarImoveis() {
  if (!local) return [];
  const tipo = $('#fTipo').value, max = +$('#fMax').value || 0, fonte = $('#fFonte').value, ordem = $('#fOrdem').value;
  let L = D.imoveis.filter(i => i.uf === local.uf
    && (!local.cidade || semAcento(i.cidade).includes(semAcento(local.cidade)))
    && (!local.bairro || semAcento(i.bairro).includes(semAcento(local.bairro)))
    && (!tipo || i.tipo === tipo) && (!max || (i.preco || 0) <= max) && (!fonte || i.tipo_fonte === fonte));
  const n = v => v == null ? Infinity : v;
  if (ordem === 'preco') L.sort((a, b) => n(a.preco) - n(b.preco));
  if (ordem === 'm2') L.sort((a, b) => n(a.preco_m2) - n(b.preco_m2));
  if (ordem === 'recente') L.sort((a, b) => (dataBR(b.encontrado_em) || 0) - (dataBR(a.encontrado_em) || 0));
  return L;
}
function placeholderImovel(tipo) {
  const casa = '<path d="M50 14l36 28v44H14V42z" fill="rgba(233,180,92,.12)" stroke="#e9b45c" stroke-width="2.5"/><rect x="42" y="58" width="16" height="28" fill="#e9b45c"/>';
  const terreno = '<path d="M8 80l30-22 22 12 32-26v36z" fill="rgba(233,180,92,.12)" stroke="#e9b45c" stroke-width="2.5"/><path d="M24 50v-18l14 6-14 6" fill="#ffd894"/>';
  const predio = '<rect x="30" y="16" width="40" height="70" rx="3" fill="rgba(233,180,92,.12)" stroke="#e9b45c" stroke-width="2.5"/>' + [26, 40, 54, 68].map(y => `<rect x="38" y="${y}" width="8" height="7" fill="#ffd894"/><rect x="54" y="${y}" width="8" height="7" fill="#ffd894" opacity=".5"/>`).join('');
  const leilao = '<path d="M30 30l20-20 14 14-20 20z" fill="#e9b45c"/><path d="M48 40l30 30" stroke="#e9b45c" stroke-width="6" stroke-linecap="round"/><rect x="14" y="76" width="44" height="10" rx="3" fill="#8a5a1c"/>';
  const d = { terreno, casa, apartamento: predio, leilao }[tipo] || casa;
  return `<div class="ph"><svg viewBox="0 0 100 100" aria-hidden="true">${d}<text x="50" y="98" text-anchor="middle" fill="#a89a87" font-size="9" font-family="Manrope">${esc(NOME_TIPO[tipo] || tipo)}</text></svg></div>`;
}
function cardImovel(im) {
  const dl = im.tipo === 'leilao' || im.tipo_fonte === 'leilao' ? dataLeilao(im) : null;
  const passou = dl && dl < hoje();
  const foto = im.foto_local ? `<img src="${esc(im.foto_local)}" alt="Foto do anúncio: ${esc(im.titulo)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph-falha'}))">` : placeholderImovel(im.tipo);
  const contatoSite = /^pelo site/i.test(im.contato || '');
  return `<article class="card imovel" data-tip="Anúncio real coletado na internet. Confira tudo direto no anúncio antes de qualquer conversa.">
    <div class="foto">${foto}
      <div class="selos">
        <span class="selo ${im.tipo_fonte === 'leilao' ? 'leilao' : ''}" data-tip="Onde o anúncio foi achado: ${esc(NOME_FONTE[im.tipo_fonte] || im.tipo_fonte)}.">${esc(im.fonte)}</span>
        ${dl ? `<span class="selo ${passou ? 'passou' : 'leilao'}" data-tip="Data do leilão informada no anúncio.${passou ? ' Essa data já passou: o leilão pode já ter ocorrido.' : ''}">Leilão ${esc(dl.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }))}${passou ? ' · pode já ter ocorrido' : ''}</span>` : ''}
      </div>
    </div>
    <div class="corpo">
      <div class="preco" data-tip="${im.tipo_fonte === 'leilao' ? 'Lance mínimo informado no leilão. O valor final pode subir com a disputa, e há custos extras (comissão do leiloeiro, ITBI, possíveis dívidas).' : 'Preço pedido no anúncio. Quase sempre há espaço para negociar.'}">${brl(im.preco, 0)}</div>
      <div class="tit">${esc(im.titulo)}</div>
      <div class="meta">
        <span data-tip="Tamanho informado no anúncio.">${im.area_m2 ? nf(im.area_m2, 0) + ' m²' : 'Área não informada'}</span>
        <span data-tip="Preço por metro quadrado: o preço dividido pela área. Serve para comparar imóveis de tamanhos diferentes.">${im.preco_m2 ? brl(im.preco_m2, 0) + '/m²' : 'R$/m²: área não informada'}</span>
        <span data-tip="Cidade e bairro do anúncio.">${esc([im.bairro, im.cidade].filter(Boolean).join(', '))} - ${esc(im.uf)}</span>
      </div>
      ${im.obs ? `<p class="obs ${ehAlerta(im.obs) ? 'alerta-obs' : ''}" data-tip="Observação de quem coletou o anúncio: pontos de atenção e comparações.">${esc(im.obs)}</p>` : ''}
      <div class="links-geo"><button type="button" class="btn peq" data-ver="${esc(im.id)}" data-tip="Abre a vista de satélite do Google neste anúncio, aqui mesmo no site.">Ver o local</button></div>
      ${linksGeo(im)}
      <div class="rodape">
        <span data-tip="Contato como aparece no anúncio.">${contatoSite ? '' : 'Contato: ' + esc(im.contato)}</span>
        <a class="btn peq ouro" href="${esc(im.link)}" target="_blank" rel="noopener" data-tip="Abre o anúncio original no site onde foi achado.">Ver anúncio ${ICO.link}</a>
      </div>
    </div>
  </article>`;
}
function renderImoveis(voar) {
  if (!local) { $('#areaImoveis').hidden = true; return; }
  $('#areaImoveis').hidden = false;
  const L = filtrarImoveis(), nomeLocal = [local.bairro, local.cidade, local.uf].filter(Boolean).join(', ');
  $('#contImoveis').textContent = L.length ? `${L.length} anúncio${L.length > 1 ? 's' : ''} em ${nomeLocal}` : `Nenhum anúncio em ${nomeLocal}`;
  $('#buscasMais').innerHTML = linksBusca(local);
  const totalLocal = D.imoveis.filter(i => i.uf === local.uf && (!local.cidade || semAcento(i.cidade).includes(semAcento(local.cidade)))).length;
  $('#filtrosImoveis').hidden = !totalLocal;
  if (!L.length) {
    $('#mapaWrap').hidden = true;
    $('#imoveis').hidden = false;
    $('#imoveis').innerHTML = `<div class="card vazio" style="grid-column:1/-1">
      <h3>${totalLocal ? 'Nenhum anúncio com esses filtros' : 'Ainda não temos anúncios coletados aqui'}</h3>
      <p class="sub">${totalLocal ? 'Tente afrouxar os filtros de tipo, preço ou fonte.' : `Use as buscas prontas abaixo para ver anúncios em ${esc(nomeLocal)}. Dica: peça ao Claude para coletar anúncios deste local, e eles passam a aparecer aqui com foto, R$/m² e mapa.`}</p>
      <div class="buscas">${linksBusca(local)}</div>
      ${linksGeo({ bairro: local.bairro, cidade: local.cidade, uf: local.uf })}
      ${PERMITE_EXTERNO ? `<div class="vista-frame" style="width:100%">${iframeGoogle({ q: nomeLocal + ', Brasil', tipo: 'k', z: local.bairro ? 15 : 13 })}</div>` : ''}
    </div>`;
    return;
  }
  if (modoImovel === 'mapa') { $('#imoveis').hidden = true; $('#mapaWrap').hidden = false; abrirMapa(voar !== false); }
  else { $('#mapaWrap').hidden = true; $('#imoveis').hidden = false; $('#imoveis').innerHTML = L.map(cardImovel).join(''); }
}
/* Mapa de satélite com Leaflet. Dentro do claude.ai as imagens remotas são bloqueadas: detectamos e mostramos alternativas. */
function painelFalhaMapa() {
  const l = local || {};
  $('#mapaFalha').hidden = false;
  $('#mapaReal').hidden = true;
  $('#mapaFalha').innerHTML = `<h3>O mapa por satélite abre na versão do site fora do Claude</h3>
    <p>Aqui dentro o navegador bloqueia as imagens de satélite de outros sites. Enquanto isso, abra o local direto no Google:</p>
    ${linksGeo({ bairro: l.bairro, cidade: l.cidade, uf: l.uf, lat: centroLocal()?.[0], lon: centroLocal()?.[1] })}`;
}
function centroLocal() {
  if (!local) return null;
  const doLocal = D.imoveis.filter(i => i.lat != null && i.uf === local.uf && (!local.cidade || semAcento(i.cidade).includes(semAcento(local.cidade))) && (!local.bairro || semAcento(i.bairro).includes(semAcento(local.bairro))));
  if (doLocal.length) return [doLocal.reduce((s, i) => s + i.lat, 0) / doLocal.length, doLocal.reduce((s, i) => s + i.lon, 0) / doLocal.length, local.bairro ? 14 : local.cidade ? 12 : 8];
  const u = UFS[local.uf];
  return u ? [u[1], u[2], 6] : [-15.8, -47.9, 4];
}
async function geocodificarLocal() {
  // tenta o Nominatim no navegador (funciona fora do claude.ai); se falhar, usa os anúncios já geocodificados
  if (!local?.cidade) return centroLocal();
  try {
    const q = [local.bairro, local.cidade, UFS[local.uf]?.[0], 'Brasil'].filter(Boolean).join(', ');
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 5000);
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q), { signal: ctl.signal });
    const j = await r.json();
    if (j[0]) return [+j[0].lat, +j[0].lon, local.bairro ? 15 : 13];
  } catch (e) { /* bloqueado ou sem rede */ }
  return centroLocal();
}
function abrirMapa(voar = true) {
  if (!local || !$('#mapaWrap') || $('#mapaWrap').hidden) return;
  const chave = lerChave();
  if (chave && PERMITE_EXTERNO && gmEstado !== 'falhou') { abrirGoogle(chave, voar); return; }
  if ($('#mapaGoogle')) $('#mapaGoogle').hidden = true;
  if (!window.L || mapaFalhou || !PERMITE_EXTERNO) { painelFalhaMapa(); return; }
  const Lf = window.L;
  if (!mapa) {
    mapa = Lf.map('mapaReal', { zoomControl: true, worldCopyJump: true }).setView([-15.8, -47.9], 4);
    const sat = Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagens Esri, Maxar, Earthstar Geographics' });
    const ruas = Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, opacity: 0.8 });
    const nomes = Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 });
    sat.addTo(mapa); ruas.addTo(mapa); nomes.addTo(mapa);
    Lf.control.layers(null, { 'Ruas': ruas, 'Nomes de lugares': nomes }, { collapsed: true }).addTo(mapa);
    let ok = 0, erro = 0;
    sat.on('tileload', () => ok++);
    sat.on('tileerror', () => erro++);
    setTimeout(() => { if (!ok && erro) { mapaFalhou = true; painelFalhaMapa(); } }, 4500);
    camadaPinos = Lf.layerGroup().addTo(mapa);
  }
  $('#mapaReal').hidden = false; $('#mapaFalha').hidden = true;
  setTimeout(() => mapa.invalidateSize(), 60);
  camadaPinos.clearLayers();
  const icone = Lf.divIcon({ className: '', html: '<div class="pino"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
  const L = filtrarImoveis().filter(i => i.lat != null);
  const usados = {};
  L.forEach(im => {
    // anúncios do mesmo bairro caem no mesmo ponto: espalha um pouco para dar para clicar em cada um
    const k = im.lat.toFixed(4) + im.lon.toFixed(4), n = usados[k] = (usados[k] || 0) + 1;
    const ang = n * 2.4, d = n > 1 ? 0.0012 * Math.sqrt(n) : 0;
    const m = Lf.marker([im.lat + Math.sin(ang) * d, im.lon + Math.cos(ang) * d], { icon: icone, title: im.titulo });
    m.bindPopup(`<div class="mini-card">${im.foto_local ? `<img src="${esc(im.foto_local)}" alt="">` : ''}
      <div class="preco">${brl(im.preco, 0)}</div><div>${esc(im.titulo)}</div>
      <div class="aprox">${im.area_m2 ? nf(im.area_m2, 0) + ' m²' : 'Área não informada'} · ${esc(im.fonte)}<br>Localização aproximada (bairro)</div>
      <div class="lk"><a href="#" data-ver="${esc(im.id)}">Ver o local</a><a href="${esc(im.link)}" target="_blank" rel="noopener">Ver anúncio</a>${linksGeo(im).replace(/<\/?div[^>]*>/g, '')}</div></div>`);
    m.addTo(camadaPinos);
  });
  if (voar) geocodificarLocal().then(c => { if (c) { if (RM) mapa.setView([c[0], c[1]], c[2]); else mapa.flyTo([c[0], c[1]], c[2], { duration: 1.6 }); } });
}
/* Google Maps embutido (iframe sem chave) para "Ver o local" */
function iframeGoogle({ lat, lon, q, tipo = 'k', z = 17 }) {
  const alvo = lat != null ? `${lat},${lon}` : encodeURIComponent(q || 'Brasil');
  const src = `https://www.google.com/maps?q=${alvo}&t=${tipo}&z=${z}&output=embed`;
  return `<iframe src="${esc(src)}" title="Mapa do Google (${tipo === 'k' ? 'satélite' : 'mapa'}) de ${esc(q || 'local do anúncio')}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
}
function verLocal(alvo) {
  const q = [alvo.bairro, alvo.cidade, alvo.uf].filter(Boolean).join(', ');
  const z = alvo.lat != null ? 16 : alvo.bairro ? 15 : alvo.cidade ? 13 : 7;
  const base = { lat: alvo.lat, lon: alvo.lon, q: q + ', Brasil', z };
  const corpo = PERMITE_EXTERNO ? `
      <div class="abas" role="tablist">
        <button class="aba on" type="button" data-t="k" data-tip="Foto de satélite com nomes de ruas.">Satélite</button>
        <button class="aba" type="button" data-t="m" data-tip="Mapa desenhado, bom para ver ruas e acessos.">Mapa</button>
        <button class="aba" type="button" id="vistaCheia" data-tip="Amplia a janela para ocupar a tela toda.">Tela cheia</button>
      </div>
      <div class="vista-frame" id="vistaFrame">${iframeGoogle({ ...base, tipo: 'k' })}</div>`
    : `<div class="mapa-falha" style="min-height:220px"><p>Aqui dentro do Claude o navegador bloqueia mapas de outros sites. Na versão do site fora do Claude, o satélite do Google aparece nesta janela.</p></div>`;
  abrirModal(`<div class="vista">
      <h2 id="modalTitulo">${esc(alvo.titulo || 'Ver o local')}</h2>
      <p class="sub">${esc(q)}${alvo.lat != null ? ' · ' + esc(alvo.loc_aprox || 'localização aproximada (bairro)') : ''}</p>
      ${corpo}
      ${linksGeo(alvo)}
    </div>`);
  $$('#modalCorpo .aba[data-t]').forEach(b => b.addEventListener('click', () => {
    $$('#modalCorpo .aba[data-t]').forEach(x => x.classList.toggle('on', x === b));
    $('#vistaFrame').innerHTML = iframeGoogle({ ...base, tipo: b.dataset.t });
  }));
  const cheia = $('#vistaCheia');
  if (cheia) cheia.addEventListener('click', () => { const on = $('#modal').classList.toggle('cheia'); cheia.classList.toggle('on', on); cheia.textContent = on ? 'Sair da tela cheia' : 'Tela cheia'; });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ver]');
  if (!b) return;
  e.preventDefault();
  const im = D.imoveis.find(i => String(i.id) === b.dataset.ver);
  if (im) verLocal(im);
});
$('#verLocal').addEventListener('click', () => {
  const c = centroLocal(), temAnuncio = D.imoveis.some(i => i.lat != null && i.uf === local?.uf && (!local.cidade || semAcento(i.cidade).includes(semAcento(local.cidade))));
  verLocal({ ...local, titulo: 'Vista do local escolhido', lat: local.cidade && !temAnuncio ? undefined : c?.[0], lon: c?.[1] });
});

/* Google Maps JavaScript API (só com a chave do próprio usuário, guardada neste aparelho) */
let gmapa = null, gmMarcas = [], gmInfo = null, gmEstado = '';
function lerChave() { const k = store.get('gmChave', ''); return typeof k === 'string' ? k.trim() : ''; }
function avisoMapa(txt) { const a = $('#mapaAviso'); if (!a) return; a.hidden = !txt; a.textContent = txt || ''; }
function carregarGoogle(chave) {
  if (window.google?.maps?.Map) return Promise.resolve();
  if (carregarGoogle.p) return carregarGoogle.p;
  carregarGoogle.p = new Promise((ok, falha) => {
    window.__gmPronto = () => ok();
    window.gm_authFailure = () => { gmEstado = 'falhou'; avisoMapa('A chave do Google Maps não funcionou (confira em Ajustes). Usando o mapa de satélite gratuito.'); if ($('#mapaGoogle')) $('#mapaGoogle').hidden = true; abrirMapa(true); };
    const s = document.createElement('script');
    s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(chave) + '&v=weekly&loading=async&callback=__gmPronto';
    s.async = true;
    s.onerror = () => falha(new Error('script'));
    document.head.appendChild(s);
    setTimeout(() => falha(new Error('tempo')), 15000);
  });
  return carregarGoogle.p;
}
const PINO_SVG = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34"><defs><radialGradient id="r" cx=".35" cy=".3"><stop offset="0" stop-color="#fff1c9"/><stop offset=".5" stop-color="#e9b45c"/><stop offset="1" stop-color="#8a5a1c"/></radialGradient></defs><circle cx="17" cy="17" r="15" fill="#ffb54d" opacity=".35"/><circle cx="17" cy="17" r="10" fill="url(#r)" stroke="#1d1306" stroke-width="2"/></svg>');
async function abrirGoogle(chave, voar) {
  let el = $('#mapaGoogle');
  if (!el) { el = document.createElement('div'); el.id = 'mapaGoogle'; el.style.height = 'min(70vh, 620px)'; el.style.minHeight = '380px'; $('#mapaWrap').prepend(el); }
  el.hidden = false; $('#mapaReal').hidden = true; $('#mapaFalha').hidden = true;
  try { await carregarGoogle(chave); } catch (e) { gmEstado = 'falhou'; avisoMapa('Não consegui carregar o Google Maps. Usando o mapa de satélite gratuito.'); el.hidden = true; abrirMapa(true); return; }
  if (gmEstado === 'falhou') return;
  const g = window.google.maps;
  if (!gmapa) {
    gmapa = new g.Map(el, { center: { lat: -15.8, lng: -47.9 }, zoom: 4, mapTypeId: 'hybrid', zoomControl: true, fullscreenControl: true, streetViewControl: true, mapTypeControl: true, gestureHandling: 'greedy' });
    gmInfo = new g.InfoWindow();
  }
  gmMarcas.forEach(m => m.setMap(null)); gmMarcas = [];
  const usados = {};
  filtrarImoveis().filter(i => i.lat != null).forEach(im => {
    const k = im.lat.toFixed(4) + im.lon.toFixed(4), n = usados[k] = (usados[k] || 0) + 1, ang = n * 2.4, d = n > 1 ? 0.0012 * Math.sqrt(n) : 0;
    const m = new g.Marker({ map: gmapa, position: { lat: im.lat + Math.sin(ang) * d, lng: im.lon + Math.cos(ang) * d }, title: im.titulo, icon: { url: PINO_SVG, scaledSize: new g.Size(34, 34), anchor: new g.Point(17, 17) } });
    m.addListener('click', () => {
      gmInfo.setContent(`<div class="mini-card gm">${im.foto_local ? `<img src="${esc(im.foto_local)}" alt="">` : ''}<div class="preco">${brl(im.preco, 0)}</div><div>${esc(im.titulo)}</div><div class="aprox">${im.area_m2 ? nf(im.area_m2, 0) + ' m²' : 'Área não informada'} · ${esc(im.fonte)} · localização aproximada (bairro)</div><div class="lk"><a href="#" data-ver="${esc(im.id)}">Ver o local</a><a href="${esc(im.link)}" target="_blank" rel="noopener">Ver anúncio</a></div></div>`);
      gmInfo.open({ map: gmapa, anchor: m });
    });
    gmMarcas.push(m);
  });
  avisoMapa('');
  if (voar) { const c = await geocodificarLocal(); if (c) { gmapa.panTo({ lat: c[0], lng: c[1] }); gmapa.setZoom(c[2]); } }
}
function iniciarAjustes() {
  const st = $('#gmStatus');
  const mostrar = () => { st.textContent = lerChave() ? 'Chave salva neste aparelho. O mapa da aba Imóveis usa o Google Maps' + (PERMITE_EXTERNO ? '.' : ' quando o site é aberto fora do Claude.') : 'Nenhuma chave salva: o mapa usa o satélite gratuito da Esri.'; };
  mostrar();
  $('#formChave').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#gmChave').value.trim();
    if (!v) { st.textContent = 'Cole a chave antes de salvar.'; return; }
    store.set('gmChave', v);
    $('#gmChave').value = '';
    gmEstado = ''; carregarGoogle.p = null;
    mostrar();
  });
  $('#gmRemover').addEventListener('click', () => {
    try { localStorage.removeItem('pi.gmChave'); } catch (e) { /* sem armazenamento */ }
    $('#gmChave').value = '';
    st.textContent = 'Chave removida deste aparelho. Recarregue a página para voltar ao mapa gratuito.';
  });
  $('#zerarTudo').addEventListener('click', () => {
    ['respostas', 'aulas', 'local'].forEach(k => { try { localStorage.removeItem('pi.' + k); } catch (e) { /* nada */ } });
    resp = { passo: 0 }; local = null;
    renderGuia(); renderModulos(); renderGauge(); renderImoveis();
    $('#lUf').value = ''; $('#lCidade').value = ''; $('#lBairro').value = '';
    $('#zerarStatus').textContent = 'Pronto: progresso, respostas e local apagados.';
  });
}

addEventListener('claude:export', e => {
  try { e.detail.setRows('#imoveis', filtrarImoveis().map(i => ({ 'Título': i.titulo, 'Tipo': i.tipo, 'Preço': i.preco, 'Área m²': i.area_m2, 'R$/m²': i.preco_m2, 'Bairro': i.bairro, 'Cidade': i.cidade, 'UF': i.uf, 'Fonte': i.fonte, 'Contato': i.contato, 'Link': i.link, 'Obs.': i.obs }))); } catch (er) { /* sem exportação */ }
});

/* ---------- 16. Profundidade: inclinação 3D e brilho que segue o mouse ---------- */
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const c = e.target.closest('.card');
  if (!c) return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
  if (RM) return;
  const forca = c.classList.contains('tilt') ? 6 : c.classList.contains('tilt-leve') ? 3 : 0;
  if (forca) c.style.transform = `perspective(900px) rotateX(${(0.5 - y) * forca}deg) rotateY(${(x - 0.5) * forca}deg) translateZ(0)`;
});
document.addEventListener('pointerout', e => {
  const c = e.target.closest('.card');
  if (c && !c.contains(e.relatedTarget)) c.style.transform = '';
});

/* ---------- 17. Início de tudo ---------- */
async function iniciar() {
  aplicarTutorial();
  const [ind, acoes, fiis, tes, hist, mestres, imoveis] = await Promise.all(['indicadores', 'acoes', 'fiis', 'tesouro', 'historico', 'mestres', 'imoveis'].map(carregar));
  Object.assign(D, { ind, acoes: acoes || [], fiis: fiis || [], tes, hist: hist || {}, mestres, imoveis: Array.isArray(imoveis) ? imoveis : (imoveis?.imoveis || []) });
  if (ind) {
    $('#dataDados').innerHTML = `Dados de ${esc(ind.ibov_data)}<span class="so-pc"> · Banco Central, Yahoo Finance e Tesouro Transparente</span>`;
    $('#fonteInicio').textContent = `Fontes: Banco Central (SGS: Selic meta, CDI, IPCA 12 meses, dólar PTAX), Yahoo Finance (Ibovespa, com atraso de cerca de 15 minutos) e Tesouro Transparente. A data da Selic (${ind.selic_data}) é futura porque o Banco Central publica a meta válida até a próxima reunião do Copom.`;
    $('#fonteMercado').textContent = `Cotações de ${acoes?.[0]?.data || ind.ibov_data} pelo Yahoo Finance (atraso de cerca de 15 minutos); rendimentos de FIIs pelo histórico de proventos; Tesouro Direto pelo Tesouro Transparente (${tes?.data_base || '—'}). As variações não incluem dividendos.`;
  } else $('#dataDados').textContent = 'Dados não encontrados: rode o build.py';
  renderIndicadores();
  renderIbov();
  renderGuia();
  renderModulos();
  renderMercado();
  renderMestres();
  iniciarImoveis();
  iniciarAjustes();
  rotear();
}
iniciar();
}
