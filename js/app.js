(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 50;
  var DATA = null, rows = [], byAddr = {}, shown = PAGE, query = '';
  var perTicket = 1000;

  var nfInt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function usd(n) { return '$' + nfInt.format(Math.round(n)); }
  function usd2(n) { return '$' + nf2.format(n); }
  function short(a) { return a.slice(0, 6) + '…' + a.slice(-4); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- mobile nav ---------- */
  var nav = $('site-nav'), navToggle = $('nav-toggle');
  function closeNav() {
    nav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.querySelector('.sr-only').textContent = '메뉴 열기';
    document.body.classList.remove('menu-lock');
  }
  navToggle.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.querySelector('.sr-only').textContent = open ? '메뉴 닫기' : '메뉴 열기';
    document.body.classList.toggle('menu-lock', open);
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeNav(); });

  /* ---------- date helpers (KST) ---------- */
  function fmtKST(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var k = new Date(d.getTime() + 9 * 3600 * 1000);
    var p = function (n) { return String(n).padStart(2, '0'); };
    return k.getUTCFullYear() + '.' + p(k.getUTCMonth() + 1) + '.' + p(k.getUTCDate()) + ' ' +
      p(k.getUTCHours()) + ':' + p(k.getUTCMinutes());
  }

  /* ---------- event period / countdown ---------- */
  var timer = null;
  function setupPeriod(ev) {
    var start = ev && ev.start ? new Date(ev.start) : null;
    var end = ev && ev.end ? new Date(ev.end) : null;
    if (!start || !end || isNaN(start) || isNaN(end)) return; // keep "추후 공개"
    var val = $('period-val'), sub = $('period-sub'), digits = $('clock-digits');
    val.textContent = fmtKST(ev.start) + ' ~ ' + fmtKST(ev.end) + ' (KST)';
    function tick() {
      var now = Date.now(), target, label;
      if (now < start) { target = start; label = '시작까지'; }
      else if (now < end) { target = end; label = '종료까지'; }
      else { digits.hidden = true; sub.textContent = '이벤트가 종료되었어요.'; clearInterval(timer); return; }
      var s = Math.max(0, Math.floor((target - now) / 1000));
      var u = { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
      Object.keys(u).forEach(function (k) {
        digits.querySelector('[data-u="' + k + '"]').textContent = String(u[k]).padStart(2, '0');
      });
      digits.hidden = false;
      sub.textContent = label;
    }
    tick(); timer = setInterval(tick, 1000);
  }

  /* ---------- dashboard ---------- */
  function renderStats() {
    var t = DATA.totals;
    $('st-volume').textContent = usd(t.total_volume_usd);
    $('st-tickets').textContent = nfInt.format(t.total_tickets);
    $('st-wallets').textContent = nfInt.format(t.participants);
    var up = $('st-updated');
    up.textContent = '';
    up.appendChild(document.createTextNode(fmtKST(DATA.updated_at)));
    up.appendChild(el('small', null, '한국 시간(KST)'));
  }

  function renderBars() {
    var ol = $('bars'); ol.textContent = '';
    var top = rows.slice(0, 10);
    if (!top.length) { ol.appendChild(el('li', 'muted', '아직 기록된 거래량이 없어요.')); return; }
    var max = top[0].volume || 1;
    top.forEach(function (r) {
      var li = el('li');
      li.appendChild(el('span', 'bar-no', String(r.rank)));
      var box = el('div');
      var t = el('div', 'bar-top');
      t.appendChild(el('span', 'bar-name', r.username || short(r.address)));
      t.appendChild(el('span', 'bar-vol', usd(r.volume)));
      var tr = el('div', 'bar-track'), i = el('i');
      i.style.width = Math.max(2, r.volume / max * 100).toFixed(1) + '%';
      tr.appendChild(i);
      box.appendChild(t); box.appendChild(tr);
      li.appendChild(box);
      ol.appendChild(li);
    });
  }

  function filtered() {
    if (!query) return rows;
    var q = query.toLowerCase();
    return rows.filter(function (r) {
      return r.address.indexOf(q) !== -1 || (r.username && r.username.toLowerCase().indexOf(q) !== -1);
    });
  }

  function renderTable() {
    var list = filtered(), body = $('rank-body');
    body.textContent = '';
    if (!list.length) {
      var tr0 = el('tr'), td0 = el('td', 'muted', rows.length ? '검색 결과가 없어요.' : '아직 기록된 거래량이 없어요.');
      td0.colSpan = 4; tr0.appendChild(td0); body.appendChild(tr0);
    }
    list.slice(0, shown).forEach(function (r) {
      var tr = el('tr', r.rank <= 3 ? 'top3' : '');
      tr.appendChild(el('td', 'c-rank', String(r.rank)));
      var w = el('td'), cell = el('div', 'w-cell');
      if (r.username) cell.appendChild(el('span', 'w-name', r.username));
      var a = el('span', 'w-addr', short(r.address));
      a.title = r.address;
      cell.appendChild(a); w.appendChild(cell); tr.appendChild(w);
      tr.appendChild(el('td', 'c-num', usd(r.volume)));
      tr.appendChild(el('td', 'c-num c-tk', nfInt.format(r.tickets)));
      body.appendChild(tr);
    });
    var shownN = Math.min(shown, list.length);
    $('rank-count').textContent = list.length
      ? (query ? '검색 결과 ' + nfInt.format(list.length) + '개 중 ' : '전체 ' + nfInt.format(list.length) + '개 중 ') + nfInt.format(shownN) + '개 표시'
      : '';
    $('rank-more').hidden = shownN >= list.length;
  }

  $('rank-more').addEventListener('click', function () { shown += PAGE; renderTable(); });
  $('rank-q').addEventListener('input', function (e) {
    query = e.target.value.trim(); shown = PAGE; renderTable();
  });

  /* ---------- lookup ---------- */
  var out = $('ck-out');
  function show(cls) { out.className = 'ck-out ' + cls; out.textContent = ''; out.hidden = false; return out; }

  function fig(label, value, cls) {
    var d = el('div', cls || ''); d.appendChild(el('dt', null, label)); d.appendChild(el('dd', null, value)); return d;
  }

  function lookup(raw) {
    var v = raw.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(v)) {
      show('ck-err').textContent = '올바른 지갑 주소가 아니에요. 0x로 시작하는 42자리 주소를 확인해 주세요.';
      return;
    }
    if (!DATA) { show('ck-miss').textContent = '데이터를 불러오는 중이에요. 잠시 후 다시 시도해 주세요.'; return; }
    var r = byAddr[v.toLowerCase()];
    if (!r) {
      var m = show('ck-miss');
      m.appendChild(el('b', null, '이 이벤트에서 기록된 거래량이 없어요.'));
      m.appendChild(el('span', 'ck-who', short(v.toLowerCase()) + ' 지갑은 아직 이벤트 거래량이 없어서 티켓이 0장이에요. RISEx에서 거래하면 $1,000마다 티켓 1장이 적립돼요.'));
      return;
    }
    var rem = r.volume - r.tickets * perTicket;           // volume mod 1000
    var left = perTicket - rem;
    var o = show('ck-win');
    var who = el('p', 'ck-who');
    who.appendChild(document.createTextNode('지갑 '));
    who.appendChild(el('b', null, (r.username ? r.username + ' · ' : '') + short(r.address)));
    o.appendChild(who);
    var dl = el('dl', 'ck-figs');
    dl.appendChild(fig('내 거래량', usd2(r.volume)));
    dl.appendChild(fig('모은 티켓', nfInt.format(r.tickets) + '장', 'hl'));
    dl.appendChild(fig('다음 티켓까지', usd2(left)));
    dl.appendChild(fig('순위', nfInt.format(r.rank) + '위 / ' + nfInt.format(rows.length)));
    o.appendChild(dl);
    var pw = el('div');
    var meta = el('div', 'prog-meta');
    meta.appendChild(el('span', null, '다음 티켓 진행률'));
    meta.appendChild(el('span', null, usd2(rem) + ' / ' + usd2(perTicket)));
    var prog = el('div', 'prog'); prog.setAttribute('role', 'progressbar');
    prog.setAttribute('aria-valuemin', '0'); prog.setAttribute('aria-valuemax', '100');
    var pct = Math.min(100, rem / perTicket * 100);
    prog.setAttribute('aria-valuenow', pct.toFixed(0));
    var bar = el('i'); bar.style.width = pct.toFixed(1) + '%'; prog.appendChild(bar);
    pw.appendChild(meta); pw.appendChild(prog); o.appendChild(pw);
  }

  $('ck-form').addEventListener('submit', function (e) {
    e.preventDefault(); lookup($('ck-addr').value);
  });

  /* ---------- load ---------- */
  function setSample(on) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (n) { n.hidden = !on; });
  }

  fetch('data/tickets.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) {
      DATA = d; rows = d.rows || []; perTicket = d.volume_per_ticket || 1000;
      rows.forEach(function (r) { byAddr[r.address.toLowerCase()] = r; });
      setSample(!!d.sample);
      setupPeriod(d.event);
      renderStats(); renderBars(); renderTable();
      var pending = $('ck-addr').value;
      if (pending) lookup(pending);
    })
    .catch(function () {
      ['st-volume', 'st-tickets', 'st-wallets', 'st-updated'].forEach(function (id) { $(id).textContent = '--'; });
      $('bars').textContent = '';
      $('bars').appendChild(el('li', 'muted', '데이터를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'));
      $('rank-body').textContent = '';
      var tr = el('tr'), td = el('td', 'muted', '데이터를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      td.colSpan = 4; tr.appendChild(td); $('rank-body').appendChild(tr);
    });
})();
