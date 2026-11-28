/* Guerrilha — "aparelho vivo" do mx.html.
   A foto do controlador mostra o estado da atualização. Só LÊ a página (barra de progresso,
   texto do progresso, indicador "Conectado" e a origem do firmware); não chama nem altera o app.js. */
(function () {
  'use strict';
  var root = document.getElementById('guiaVivo');
  if (!root) return;

  // Desenhos vetoriais (SVG) dos tres modelos, vista de cima, ja na pagina.
  // Cada chave e <g class="mx-fs" data-fs="N">; a tela e .mx-lcd (resolucao real escalada).
  var MODELOS = {
    mx4: { tw: 240, th: 240, n: 4 },
    mx6: { tw: 240, th: 240, n: 6 },
    mx8: { tw: 480, th: 320, n: 8 }
  };
  var foto = root.querySelector('.av-photo');
  var tela = null;
  var capN = root.querySelector('.av-n');
  var capT = root.querySelector('.av-caption p');
  var tabs = document.querySelectorAll('[data-modelo]');
  var chain = document.querySelectorAll('#avChain li');
  var meter = document.getElementById('avMeter');
  var pct = document.getElementById('avPct');
  var leds = [], tag, usb, svgAtual = null, modelo = 'mx6', ultimo = '';

  for (var i = 0; i < 24; i++) meter.appendChild(document.createElement('i'));

  function nome() { return modelo.toUpperCase().replace('MX', 'MX-'); }

  // A tela do SVG tem o tamanho dela no desenho; o conteudo e montado na resolucao real
  // (240x240 / 480x320) e reduzido para caber, como na tela de verdade.
  function ajustaTela() {
    if (!tela || !svgAtual) return;
    var m = MODELOS[modelo], box = tela.parentNode;   // div.mx-lcd
    var bw = parseFloat(box.style.width), bh = parseFloat(box.style.height);
    var k = Math.min(bw / m.tw, bh / m.th);
    tela.style.width = m.tw + 'px'; tela.style.height = m.th + 'px';
    tela.style.transform = 'translate(' + ((bw - m.tw * k) / 2) + 'px,' + ((bh - m.th * k) / 2) + 'px) scale(' + k + ')';
  }

  function monta(id) {
    var m = MODELOS[id]; modelo = id;
    root.querySelectorAll('.mx-svg').forEach(function (s) { s.style.display = s.classList.contains('mx-' + id) ? '' : 'none'; });
    svgAtual = root.querySelector('.mx-svg.mx-' + id);
    leds = [];
    for (var n = 1; n <= m.n; n++) leds.push(svgAtual.querySelector('.mx-fs[data-fs="' + n + '"]'));
    var box = svgAtual.querySelector('.mx-lcd');
    box.classList.add('on');
    if (!box.querySelector('.av-tela')) {
      var t = document.createElement('div'); t.className = 'av-tela'; box.appendChild(t);
    }
    tela = box.querySelector('.av-tela');
    tela.classList.toggle('w480', m.tw === 480);
    if (!tag) {
      tag = document.createElement('span'); tag.className = 'av-tag'; foto.appendChild(tag);
      usb = document.createElement('span'); usb.className = 'av-usb'; usb.textContent = 'LIGUE O USB · PORTA DVC (ATRÁS)'; foto.appendChild(usb);
    }
    posicionaEtiquetas();
    tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.modelo === id)); });
    try { localStorage.setItem('gp_guia_modelo', id); } catch (e) {}
    ajustaTela(); ultimo = ''; atualiza();
  }

  // Etiqueta "FS1" sobre a chave 1 e aviso de USB na borda de tras (em % da foto).
  function posicionaEtiquetas() {
    if (!svgAtual || !leds[0]) return;
    var fr = foto.getBoundingClientRect(), r = leds[0].getBoundingClientRect(), sr = svgAtual.getBoundingClientRect();
    if (!fr.width) return;
    tag.style.left = ((r.left + r.width / 2 - fr.left) / fr.width * 100) + '%';
    tag.style.top = ((r.top - fr.top) / fr.height * 100) + '%';
    tag.classList.toggle('av-tag--esq', (r.left - fr.left) / fr.width < 0.2);
    usb.style.left = '50%';
    usb.style.top = ((sr.top - fr.top) / fr.height * 100 + 1) + '%';
  }

  var COR = { 'c-red': '#ff3b30', 'c-white': '#ffffff', 'c-blue': '#3fa9ff', 'c-green': '#35e07a', 'c-amber': '#ffb02e' };
  function setLeds(fn) {
    leds.forEach(function (l, i) {
      if (!l) return;
      var c = (fn(i) || '').split(' '), cor = '';
      c.forEach(function (x) { if (COR[x]) cor = COR[x]; });
      l.classList.toggle('on', !!cor);
      l.classList.toggle('pulse', c.indexOf('pulse') >= 0);
      l.classList.toggle('blink', c.indexOf('blink') >= 0);
      l.classList.toggle('press', c.indexOf('press') >= 0);
      if (cor) l.style.setProperty('--c', cor);
    });
  }
  function setTag(txt, cls) { var esq = tag.classList.contains('av-tag--esq'); tag.textContent = txt || ''; tag.className = 'av-tag' + (esq ? ' av-tag--esq' : '') + (txt ? ' show ' + (cls || '') : ''); }
  function legenda(n, t) { capN.textContent = n; capT.textContent = t; }
  function setChain(agora, feitos, erro) {
    chain.forEach(function (li, k) { li.className = k < feitos ? 'done' : (k === agora ? (erro ? 'now err' : 'now') : ''); });
  }
  function setMeter(v, cls) {
    var n = Math.round(v * 24 / 100);
    meter.querySelectorAll('i').forEach(function (b, k) { b.className = k < n ? 'on ' + (cls || '') : ''; });
    pct.textContent = Math.round(v) + '%';
  }
  // Texto na tela: cada linha encolhe para caber na largura (Bank Gothic é larga, ~0,95em por letra)
  function setTela(html) {
    if (!tela) return;
    tela.innerHTML = html || ''; tela.classList.toggle('on', !!html);
    var m = MODELOS[modelo], base = { l1: 26, big: 88, l2: 22 };
    if (m.tw === 480) base = { l1: 34, big: 130, l2: 30 };
    if (!tela) return;
    Object.keys(base).forEach(function (c) {
      var e = tela.querySelector('.' + c); if (!e) return;
      var n = Math.max(2, e.textContent.length);
      e.style.fontSize = Math.min(base[c], (m.tw * 0.9) / (n * 0.95)).toFixed(1) + 'px';
    });
  }
  function piscaTela() { tela.classList.remove('flick'); void tela.offsetWidth; tela.classList.add('flick'); }

  // ---- estado real da página ----
  var elProg = document.getElementById('progress');
  var elLabel = document.getElementById('progressLabel');
  var elStatus = document.getElementById('statusState');
  var elFab = document.getElementById('fwSourceFactory');
  function estadoReal() {
    var v = elProg ? Number(elProg.value) || 0 : 0;
    var txt = elLabel ? elLabel.textContent || '' : '';
    var con = !!(elStatus && elStatus.classList.contains('status-pill--on'));
    var fab = !!(elFab && elFab.checked);
    if (/falha/i.test(txt)) return { s: 'erro', fab: fab };
    if (v >= 100 || /conclu/i.test(txt)) return { s: 'pronto', fab: fab };
    if (v >= 2) return { s: 'gravando', v: v, fab: fab, txt: txt };
    if (con) return { s: 'conectado', fab: fab };
    return { s: 'espera', fab: fab };
  }

  // ---- "como entrar no modo gravação" em loop enquanto desconectado ----
  var FASES = [{ t: 1500, f: 'off' }, { t: 2400, f: 'fs1' }, { t: 2400, f: 'usb' }, { t: 2800, f: 'branco' }];
  var fase = 0, faseAte = 0;
  var reduz = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function desenhaEspera(f) {
    root.classList.toggle('av--off', f === 'off');
    usb.classList.toggle('show', f === 'usb' || f === 'branco');
    setTela(''); setChain(0, 0); setMeter(0);
    if (f === 'off') { setLeds(function () { return ''; }); setTag(''); legenda('PASSO 1', 'Comece com o controlador desligado e o cabo USB solto.'); }
    if (f === 'fs1') { setLeds(function (i) { return i === 0 ? 'c-red pulse press' : ''; }); setTag('FS1 · SEGURE'); legenda('PASSO 1', 'Segure a FS1…'); }
    if (f === 'usb') { setLeds(function (i) { return i === 0 ? 'c-red pulse press' : ''; }); setTag('FS1 · SEGURE'); legenda('PASSO 1', '…e, sem soltar, ligue o cabo USB na porta DVC.'); }
    if (f === 'branco') { setLeds(function () { return 'c-white'; }); setTag('FS1 · SOLTE', 'white'); legenda('PASSO 2', 'LEDs brancos: pode soltar a FS1. Agora clique em Conectar dispositivo.'); }
  }

  function atualiza() {
    if (!leds.length) return;
    var e = estadoReal();
    document.body.classList.toggle('av--fab', e.fab);
    document.body.classList.toggle('av--rec', e.s === 'gravando');
    var chave = e.s + '|' + (e.v || 0) + '|' + e.fab + '|' + modelo;
    if (e.s === 'espera') {
      var agora = Date.now();
      if (reduz) { if (ultimo !== chave) desenhaEspera('branco'); ultimo = chave; return; }
      if (ultimo.indexOf('espera') !== 0) { fase = 0; faseAte = 0; }
      if (agora >= faseAte) { desenhaEspera(FASES[fase].f); faseAte = agora + FASES[fase].t; fase = (fase + 1) % FASES.length; }
      ultimo = chave; return;
    }
    if (chave === ultimo) return;
    ultimo = chave;
    root.classList.remove('av--off'); usb.classList.remove('show'); setTag('');
    var cor = e.fab ? 'c-amber' : 'c-red';
    switch (e.s) {
      case 'conectado':
        setLeds(function (i) { return i === 0 ? 'c-blue' : 'c-white'; }); setChain(2, 2); setMeter(0);
        if (e.fab) {
          setTela('<div class="l1">' + nome() + '</div><div class="big amb">FÁBRICA</div><div class="l2">APAGA TUDO</div>');
          legenda('FÁBRICA', 'Restauração de fábrica escolhida: apaga presets, calibrações e configurações. Use só se o controlador não ligar.');
        } else {
          setTela('<div class="l1">CONECTADO</div><div class="big blu">' + nome() + '</div><div class="l2">PRONTO P/ GRAVAR</div>');
          legenda('PASSO 3', 'Controlador conectado. Escolha a origem do firmware e clique em Gravar firmware.');
        }
        piscaTela(); break;
      case 'gravando':
        var p = Math.max(0, Math.min(1, (e.v - 18) / 78)), n = leds.length, aceso = p * n;
        setLeds(function (i) { return i < Math.floor(aceso) ? cor : (i === Math.floor(aceso) && e.v >= 18 ? cor + ' pulse' : ''); });
        setChain(3, 3); setMeter(e.v, e.fab ? 'amb' : '');
        var tit = e.v < 18 ? 'PREPARANDO' : (e.fab ? 'RESTAURANDO' : 'GRAVANDO');
        setTela('<div class="l1">' + tit + '</div><div class="big">' + Math.round(e.v) + '<span class="' + (e.fab ? 'amb' : 'red') + '">%</span></div>' +
          '<div class="bar' + (e.fab ? ' amb' : '') + '"><i style="width:' + Math.round(e.v) + '%"></i></div><div class="l2 dim">NÃO DESCONECTE</div>');
        legenda(e.fab ? 'FÁBRICA' : 'PASSO 4', 'Gravando… cada chave que acende é um pedaço do caminho. Não desconecte o cabo.');
        break;
      case 'pronto':
        setLeds(function () { return 'c-green'; }); setChain(5, 5); setMeter(100, 'g');
        setTela('<div class="l1">' + nome() + '</div><div class="big grn">OK</div><div class="l2 grn">' + (e.fab ? 'RESTAURADO' : 'ATUALIZADO') + '</div>');
        legenda('PRONTO', 'Concluído! O controlador está reiniciando.'); piscaTela(); break;
      case 'erro':
        setLeds(function () { return 'c-red blink'; }); setChain(3, 3, true); setMeter(0);
        setTela('<div class="l1">FALHA</div><div class="big red">ERRO</div><div class="l2">REFAÇA O PASSO 1</div>');
        legenda('ERRO', 'A gravação parou. Abra o registro técnico, refaça o modo gravação (FS1 + USB) e tente de novo.'); break;
    }
  }

  // ---- notas da versão no visor (texto puro, sem HTML) ----
  (function notas() {
    var box = document.getElementById('avNotes'), ver = document.getElementById('avNotesVer');
    var dir = document.documentElement.getAttribute('data-firmware-dir') || 'latest-mx';
    fetch('firmware/' + dir + '/manifest.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) {
        if (m && m.version) ver.textContent = 'Versão ' + m.version;
        var arq = (m && typeof m.notas === 'string' && m.notas.trim()) ? m.notas.trim() : 'notas-da-versao.txt';
        return fetch('firmware/' + dir + '/' + arq, { cache: 'no-store' });
      })
      .then(function (r) { return r && r.ok ? r.text() : ''; })
      .then(function (t) { box.textContent = t.trim() || 'Sem notas para esta versão.'; })
      .catch(function () { box.textContent = 'Não foi possível carregar as notas da versão.'; });
  })();

  tabs.forEach(function (b) { b.addEventListener('click', function () { monta(b.dataset.modelo); }); });
  window.addEventListener('resize', posicionaEtiquetas);
  if (window.ResizeObserver) new ResizeObserver(posicionaEtiquetas).observe(foto);
  var salvo = 'mx6';
  try { salvo = localStorage.getItem('gp_guia_modelo') || salvo; } catch (e) {}
  monta(MODELOS[salvo] ? salvo : 'mx6');
  setInterval(atualiza, 200);
})();
