(function () {
  var box = document.querySelector('[data-peso-prev]');
  if (!box || box.dataset.ok) return; box.dataset.ok = 1;
  var cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  /* plano do topo da base (mm) -> pixels da imagem (projeção ortográfica, 30°) */
  /* cada modelo tem a sua escala: data-esc (px/mm) e data-cy (altura do topo da base); data-furo = tem microfone na frente (Freddie) */
  var ESC = parseFloat(box.dataset.esc) || 6.9565, CY = parseFloat(box.dataset.cy) || 929.18, FURO = box.dataset.furo === '1';
  var V = {
    frente: { src: box.dataset.frente, fig: box.dataset.frenteFig, M: [ESC, 0, 0, -ESC / 2, 512, CY] },
    tras: { src: box.dataset.tras, fig: box.dataset.trasFig, M: [-ESC, 0, 0, ESC / 2, 512, CY] }
  };
  /* mesmas regras da produção: Liberation Sans Bold (= Arial Bold), espaçamento 1,2 mm,
     letras com o pé na borda; frente centrada em 270° (até 150°), trás em 90° (até 104°) */
  var L = { frente: { c: 270, max: 150, ph: 'Seu texto aqui' }, tras: { c: 90, max: 104, ph: '' } };
  var FONT = "Arial, 'Liberation Sans', 'Helvetica Neue', Helvetica, sans-serif", TRACK = 1.2, ZPX = ESC * 0.866 * 0.8;
  var IN = { frente: document.querySelector('[data-peso-in="frente"]'), tras: document.querySelector('[data-peso-in="tras"]') };
  var view = 'frente', img = {};
  function load(u) { return new Promise(function (r) { if (!u) return r(null); var i = new Image(); i.decoding = 'async'; i.onload = function () { r(i); }; i.onerror = function () { r(null); }; i.src = u; }); }
  function fit1(txt, max, top) {
    var size = top, adv, len, rb, arc;
    for (var k = 0; k < 30; k++) {
      ctx.font = '700 ' + (size * 10) + 'px ' + FONT;
      adv = []; len = 0;
      for (var i = 0; i < txt.length; i++) { var w = ctx.measureText(txt[i]).width / 10; adv.push(w); len += w + (i < txt.length - 1 ? TRACK : 0); }
      rb = 37.3 - 0.212 * size; arc = len / rb * 180 / Math.PI;
      if (arc <= max || size <= 8) break;
      size = Math.max(8, size * max / arc * 0.995);
    }
    return { size: size, adv: adv, len: len, rb: rb, arc: arc };
  }
  /* Freddie: letra grande só até 104°; acima disso, letra de até 9 mm para não encostar no furo do microfone */
  function fit(txt, side) {
    var max = L[side].max, a;
    if (!(FURO && side === 'frente')) return fit1(txt, max, 12.5);
    a = fit1(txt, 104, 12.5);
    var b = fit1(txt, max, 9);
    return a.arc <= 104.5 && a.size >= b.size ? a : b;
  }
  function glyphs(txt, side, M, dx, dy, fill) {
    var f = fit(txt, side), c = L[side].c * Math.PI / 180, s = -f.len / 2;
    ctx.font = '700 ' + (f.size * 10) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = fill;
    for (var i = 0; i < txt.length; i++) {
      var w = f.adv[i], th = c + (s + w / 2) / f.rb, cs = Math.cos(th), sn = Math.sin(th);
      s += w + TRACK;
      if (txt[i] === ' ') continue;
      ctx.setTransform(M[0], M[1], M[2], M[3], M[4] + dx, M[5] + dy);
      ctx.transform(-sn, cs, cs, sn, f.rb * cs, f.rb * sn);
      ctx.scale(.1, .1);
      ctx.fillText(txt[i], 0, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function line(txt, side, M, ghost) {
    if (!txt) return;
    if (ghost) { glyphs(txt, side, M, 0, 0, 'rgba(20,20,22,.28)'); return; }
    glyphs(txt, side, M, 3, 4, 'rgba(0,0,0,.30)');
    var n = 6;
    for (var k = 0; k < n; k++) glyphs(txt, side, M, 0, -ZPX * k / n, '#0a0a0b');
    glyphs(txt, side, M, -.7, -ZPX - .7, '#3a3a3e');
    glyphs(txt, side, M, 0, -ZPX, '#1d1d20');
  }
  function draw() {
    var v = V[view], a = img[view];
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!a || !a.bg) return;
    ctx.drawImage(a.bg, 0, 0, W, H);
    ['frente', 'tras'].forEach(function (s) {
      var t = (IN[s] && IN[s].value || '').trim();
      line(t || L[s].ph, s, v.M, !t);
    });
    if (a.fig) ctx.drawImage(a.fig, 0, 0, W, H);
  }
  function setView(v) {
    view = v;
    box.querySelectorAll('[data-peso-v]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.pesoV === v ? 'true' : 'false'); });
    if (img[v]) return draw();
    Promise.all([load(V[v].src), load(V[v].fig)]).then(function (r) { img[v] = { bg: r[0], fig: r[1] }; if (view === v) draw(); });
  }
  box.querySelectorAll('[data-peso-v]').forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.pesoV); }); });
  ['frente', 'tras'].forEach(function (s) {
    var i = IN[s]; if (!i) return;
    i.addEventListener('input', function () { if (view !== s) setView(s); else draw(); });
    i.addEventListener('focus', function () { if (view !== s) setView(s); });
  });
  var go = function () { setView('frente'); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
})();
