/* core: namespace, storage, toast, clipboard, theme / effects / text-size settings */
(function () {
  'use strict';
  var R = window.Retro = window.Retro || {};
  R.$ = function (s, r) { return (r || document).querySelector(s); };
  R.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  R.root = document.documentElement;
  R.ROOT = window.ROOT || '';

  var store = R.store = {
    get: function (k, d) { try { var v = localStorage.getItem('retro:' + k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('retro:' + k, v); } catch (e) { /* private mode */ } }
  };

  var toastTimer;
  R.toast = function (msg) {
    var t = R.$('#toast');
    if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 1800);
  };

  R.copy = function (text, ok) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok && ok(); } catch (e) { R.toast('Press Ctrl+C to copy'); }
      ta.remove();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { ok && ok(); }, fallback);
    else fallback();
  };

  /* ---- theme: auto | light | dark ------------------------------------- */
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  R.themePref = function () { return store.get('theme', 'auto'); };
  R.applyTheme = function () {
    var p = R.themePref(), m = p === 'auto' ? (mq.matches ? 'dark' : 'light') : p;
    if (R.root.dataset.mode !== m) {
      R.root.dataset.mode = m;
      document.dispatchEvent(new Event('themechange'));
    }
  };
  R.setTheme = function (p) { store.set('theme', p); R.applyTheme(); R.syncSettings(); };
  R.toggleTheme = function () { R.setTheme(R.root.dataset.mode === 'dark' ? 'light' : 'dark'); };
  if (mq.addEventListener) mq.addEventListener('change', R.applyTheme);

  /* ---- effects + text size -------------------------------------------- */
  R.setFx = function (on) {
    store.set('fx', on ? 'on' : 'off');
    R.root.dataset.fx = on ? 'on' : 'off';
    R.syncSettings();
  };
  R.setScale = function (v) {
    v = Math.max(.8, Math.min(1.6, Math.round(v * 100) / 100));
    store.set('scale', String(v));
    R.root.style.setProperty('--scale', v);
    R.syncSettings();
  };
  R.fxOn = function () { return R.root.dataset.fx !== 'off'; };
  R.syncSettings = function () {
    var p = R.themePref();
    R.$$('#settings input[name="theme"]').forEach(function (i) { i.checked = i.value === p; });
    var fx = R.$('#settings input[name="fx"]'); if (fx) fx.checked = R.fxOn();
    var b = R.$('#theme-btn'); if (b) b.textContent = R.root.dataset.mode === 'dark' ? '\u2600' : '\u263e';
  };
  document.addEventListener('themechange', R.syncSettings);
})();

/* math: KaTeX rendering; click a formula to copy its LaTeX */
(function () {
  'use strict';
  var R = window.Retro;
  R.renderMath = function (scope) {
    if (!window.katex) return;
    R.$$('.math:not(.done)', scope).forEach(function (el) {
      var tex = el.textContent;
      try {
        window.katex.render(tex, el, {
          displayMode: el.classList.contains('display'),
          throwOnError: false, strict: 'ignore',
          macros: Object.assign({}, window.MACROS || {})
        });
        el.dataset.tex = tex; el.title = 'Click to copy LaTeX'; el.classList.add('done');
      } catch (e) { el.classList.add('math-error'); }
    });
  };
  R.renderMath();
  document.addEventListener('click', function (e) {
    var m = e.target.closest && e.target.closest('.math.done');
    if (!m || String(window.getSelection())) return;
    R.copy(m.dataset.tex, function () {
      m.classList.add('copied'); R.toast('LaTeX copied');
      setTimeout(function () { m.classList.remove('copied'); }, 900);
    });
  });
})();

/* code blocks: copy + wrap toggle */
(function () {
  'use strict';
  var R = window.Retro;
  R.$$('.codeblock').forEach(function (b) {
    var copy = R.$('.copy', b), code = R.$('code', b), wrap = R.$('.wrap-btn', b);
    if (copy) copy.addEventListener('click', function () {
      R.copy(code.textContent, function () {
        copy.textContent = 'Copied!'; R.toast('Code copied');
        setTimeout(function () { copy.textContent = 'Copy'; }, 1500);
      });
    });
    if (wrap) wrap.addEventListener('click', function () {
      var on = b.classList.toggle('wrap'); wrap.setAttribute('aria-pressed', String(on));
    });
  });
})();

/* content niceties: progress bar, TOC scroll-spy, heading links, lightbox, sortable tables, back-to-top */
(function () {
  'use strict';
  var R = window.Retro, $ = R.$, $$ = R.$$;

  /* reading progress */
  var bar = $('#progress');
  if (bar && $('.post')) {
    window.addEventListener('scroll', function () {
      var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max > 0 ? h.scrollTop / max * 100 : 0) + '%';
    }, { passive: true });
  }

  /* back to top */
  var top = $('#to-top');
  if (top) {
    window.addEventListener('scroll', function () { top.hidden = window.scrollY < 600; }, { passive: true });
    top.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
  }

  /* TOC scroll-spy */
  var links = $$('.toc a');
  if (links.length && 'IntersectionObserver' in window) {
    var map = {}, cur = null;
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (cur) cur.removeAttribute('aria-current');
        cur = map[e.target.id]; if (cur) cur.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '0px 0px -75% 0px' });
    Object.keys(map).forEach(function (id) { var h = document.getElementById(id); if (h) io.observe(h); });
  }

  /* clicking a heading anchor copies its deep link */
  $$('.prose .anchor').forEach(function (a) {
    a.addEventListener('click', function () {
      var url = location.href.split('#')[0] + a.getAttribute('href');
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function () { R.toast('Link copied'); });
    });
  });

  /* image lightbox */
  var lb = $('#lightbox');
  if (lb) {
    var big = $('img', lb);
    $$('.prose img').forEach(function (img) {
      img.classList.add('zoomable');
      img.addEventListener('click', function () { big.src = img.currentSrc || img.src; big.alt = img.alt; lb.hidden = false; });
    });
    lb.addEventListener('click', function () { lb.hidden = true; });
  }

  /* sortable tables: click a header */
  $$('.prose table').forEach(function (t) {
    var heads = $$('thead th', t), body = $('tbody', t);
    if (!body || body.rows.length < 3) return;
    heads.forEach(function (th, i) {
      th.setAttribute('aria-sort', 'none'); th.tabIndex = 0; th.title = 'Click to sort';
      function sort() {
        var dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
        heads.forEach(function (h) { h.setAttribute('aria-sort', 'none'); });
        th.setAttribute('aria-sort', dir);
        var rows = Array.prototype.slice.call(body.rows);
        rows.sort(function (a, b) {
          var x = a.cells[i].textContent.trim(), y = b.cells[i].textContent.trim(), nx = parseFloat(x), ny = parseFloat(y);
          var c = (!isNaN(nx) && !isNaN(ny)) ? nx - ny : x.localeCompare(y, undefined, { numeric: true });
          return dir === 'ascending' ? c : -c;
        });
        rows.forEach(function (r) { body.appendChild(r); });
      }
      th.addEventListener('click', sort);
      th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sort(); } });
    });
  });
})();

/* tag filter chips + j/k list navigation */
(function () {
  'use strict';
  var R = window.Retro, chips = R.$$('.fchip');
  var active = null;
  function apply() {
    R.$$('.entries .entry').forEach(function (li) {
      var tags = (li.dataset.tags || '').split(' ');
      li.hidden = !!active && tags.indexOf(active) < 0;
    });
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.tag === active)); });
    window.__ftag = active;
    document.dispatchEvent(new CustomEvent('tagfilter', { detail: active }));
    var n = R.$$('.entries .entry:not([hidden])').length, c = R.$('#filter-count');
    if (c) c.textContent = active ? n + ' shown' : '';
  }
  if (chips.length) {
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        active = active === c.dataset.tag ? null : c.dataset.tag;
        apply();
        if (history.replaceState) history.replaceState(null, '', active ? '#tag-' + active : location.pathname);
      });
    });
    var m = location.hash.match(/^#tag-(.+)$/);
    if (m) { active = decodeURIComponent(m[1]); apply(); }
  }

  /* j / k move through list entries, Enter opens */
  var idx = -1;
  R.moveEntry = function (d) {
    var items = R.$$('.entries .entry:not([hidden])');
    if (!items.length) return false;
    if (items[idx]) items[idx].classList.remove('kbd-focus');
    idx = Math.max(0, Math.min(items.length - 1, idx + d));
    items[idx].classList.add('kbd-focus');
    items[idx].scrollIntoView({ block: 'center' });
    return true;
  };
  R.openEntry = function () {
    var cur = R.$('.entries .entry.kbd-focus a.etitle');
    if (cur) { location.href = cur.href; return true; }
    return false;
  };
})();

/* search: words, #tag and cat:name filters; ranked results with highlighted snippets */
(function () {
  'use strict';
  var R = window.Retro, box = R.$('#search'), inp = box && R.$('input', box), list = R.$('#search-results');
  if (!box) return;
  var sel = 0, res = [], words = [], lowered = false;

  function lower() {
    if (lowered) return;
    (window.SEARCH_INDEX || []).forEach(function (d) { d.lx = d.x.toLowerCase(); d.lt = d.t.toLowerCase(); d.lg = d.g.join(' ').toLowerCase(); });
    lowered = true;
  }
  function score(d) {
    var s = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], hit = 0;
      if (d.lt === w) hit += 30;
      else if (d.lt.indexOf(w) === 0) hit += 16;
      else if (d.lt.indexOf(w) >= 0) hit += 10;
      if (d.lg.indexOf(w) >= 0) hit += 6;
      var p = d.lx.indexOf(w);
      if (p >= 0) hit += 2 + (d.lx.split(w).length > 3 ? 1 : 0);
      if (!hit) return 0;
      s += hit;
    }
    return s;
  }
  function run() {
    lower();
    var idx = window.SEARCH_INDEX || [], tag = null, cat = null;
    words = [];
    inp.value.trim().toLowerCase().split(/\s+/).forEach(function (w) {
      if (!w) return;
      if (w.charAt(0) === '#' && w.length > 1) tag = w.slice(1);
      else if (/^(cat|in):./.test(w)) cat = w.split(':')[1];
      else words.push(w);
    });
    var pool = idx.filter(function (d) {
      return (!tag || d.g.some(function (t) { return t.toLowerCase() === tag; })) &&
             (!cat || d.c.toLowerCase().indexOf(cat) === 0);
    });
    if (!words.length) res = pool.slice(0, 10);
    else res = pool.map(function (d) { return { d: d, s: score(d) }; })
      .filter(function (r) { return r.s > 0; })
      .sort(function (a, b) { return b.s - a.s || (a.d.d < b.d.d ? 1 : -1); })
      .slice(0, 30).map(function (r) { return r.d; });
    sel = 0; draw();
  }
  function mark(el, text) {
    if (!words.length) { el.textContent = text; return; }
    var rx = new RegExp('(' + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'ig');
    text.split(rx).forEach(function (part, i) {
      if (i % 2) { var m = document.createElement('mark'); m.textContent = part; el.appendChild(m); }
      else el.appendChild(document.createTextNode(part));
    });
  }
  function snippet(d) {
    if (!words.length) return '';
    var p = -1;
    for (var i = 0; i < words.length && p < 0; i++) p = d.lx.indexOf(words[i]);
    if (p < 0) return '';
    var a = Math.max(0, p - 50), b = Math.min(d.x.length, p + 110);
    return (a ? '\u2026' : '') + d.x.slice(a, b) + (b < d.x.length ? '\u2026' : '');
  }
  function draw() {
    list.innerHTML = '';
    if (!res.length) {
      var e = document.createElement('li'); e.className = 'empty'; e.textContent = 'No results. Try fewer words.'; list.appendChild(e); return;
    }
    res.forEach(function (d, i) {
      var li = document.createElement('li'), a = document.createElement('a'), t = document.createElement('span'), s = document.createElement('small'), sn = snippet(d);
      a.href = R.ROOT + d.u;
      mark(t, d.i + ' ' + d.t); a.appendChild(t);
      s.textContent = d.c + ' \u00b7 ' + d.d + (d.g.length ? ' \u00b7 ' + d.g.map(function (x) { return '#' + x; }).join(' ') : '');
      a.appendChild(s);
      if (sn) { var q = document.createElement('small'); mark(q, sn); a.appendChild(q); }
      li.appendChild(a); if (i === sel) li.className = 'sel'; list.appendChild(li);
    });
    var cur = R.$('li.sel', list); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }
  R.openSearch = function (prefill) { box.hidden = false; inp.value = prefill || ''; run(); inp.focus(); };
  R.closeSearch = function () { box.hidden = true; inp.blur(); };
  var btn = R.$('#search-btn'); if (btn) btn.addEventListener('click', function () { R.openSearch(); });
  box.addEventListener('click', function (e) { if (e.target === box) R.closeSearch(); });
  inp.addEventListener('input', run);
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, res.length - 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); }
    else if (e.key === 'Enter' && res[sel]) location.href = R.ROOT + res[sel].u;
    else if (e.key === 'Escape') R.closeSearch();
  });
})();

/* neuron map: force-directed graph of notes (soma) and tags (diamonds).
   Modes: full (index page, interactive), local (note sidebar), mini (home card). */
(function () {
  'use strict';
  var R = window.Retro;

  function cssv(el, n) { return getComputedStyle(el).getPropertyValue(n).trim() || '#888'; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

  R.NeuroMap = function (canvas, o) {
    var G = window.GRAPH || { nodes: [], links: [], tags: {} };
    var mode = o.mode, mini = mode === 'mini', local = mode === 'local', full = mode === 'full', ROOT = o.root || '';
    var ctx = canvas.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, nodes = [], edges = [], hover = null, drag = null, panning = null, moved = false;
    var alpha = 1, t = 0, raf = 0, col = {}, view = { k: 1, x: 0, y: 0 }, query = '';
    var ftag = window.__ftag || null;
    var wrap = canvas.parentNode, tip = null;

    /* ---- choose notes ------------------------------------------------- */
    var src = G.nodes.slice();
    if (local && o.center) {
      var ids = [o.center];
      G.links.forEach(function (l) {
        if (l[0] === o.center && ids.indexOf(l[1]) < 0) ids.push(l[1]);
        if (l[1] === o.center && ids.indexOf(l[0]) < 0) ids.push(l[0]);
      });
      var c0 = G.nodes.filter(function (n) { return n.id === o.center; })[0], ct = c0 ? c0.tags : [];
      G.nodes.forEach(function (n) {
        if (ids.indexOf(n.id) < 0 && n.tags.some(function (x) { return ct.indexOf(x) >= 0; })) ids.push(n.id);
      });
      src = ids.slice(0, 18).map(function (id) { return G.nodes.filter(function (n) { return n.id === id; })[0]; }).filter(Boolean);
    }
    var byId = {};
    src.forEach(function (n) {
      var d = { k: 'n', id: n.id, label: n.title, url: n.url, tags: n.tags, date: n.date, x: 0, y: 0, vx: 0, vy: 0, deg: 0, seed: hash(n.id), center: n.id === o.center };
      byId[n.id] = d; nodes.push(d);
    });
    var tagCount = {}, tagNode = {};
    src.forEach(function (n) { n.tags.forEach(function (x) { tagCount[x] = (tagCount[x] || 0) + 1; }); });
    Object.keys(tagCount).forEach(function (x) {
      if (tagCount[x] >= 2) {
        var d = { k: 't', label: '#' + x, tag: x, url: G.tags[x], x: 0, y: 0, vx: 0, vy: 0, deg: 0, seed: hash(x), tags: [] };
        tagNode[x] = d; nodes.push(d);
      }
    });
    G.links.forEach(function (l) {
      var a = byId[l[0]], b = byId[l[1]];
      if (a && b) { edges.push({ a: a, b: b, k: 'l', bend: (hash(l[0] + l[1]) - .5) * 50, ph: hash(l[1] + l[0]) }); a.deg++; b.deg++; }
    });
    src.forEach(function (n) {
      n.tags.forEach(function (x) {
        if (tagNode[x]) { edges.push({ a: byId[n.id], b: tagNode[x], k: 't', bend: (hash(n.id + x) - .5) * 30, ph: hash(x + n.id) }); byId[n.id].deg += .3; }
      });
    });
    nodes.forEach(function (n) { n.r = n.k === 'n' ? (mini ? 3 : 4.5) + Math.min(n.deg, 6) * (mini ? .5 : 1.1) : (mini ? 1.5 : 3); });

    if (!nodes.length) {
      canvas.insertAdjacentHTML('afterend', '<p class="empty">No notes yet. Add Markdown files to content/notes/.</p>');
      canvas.style.display = 'none'; return;
    }

    /* ---- helpers ------------------------------------------------------ */
    function off(n) {
      if (ftag && (n.k === 'n' ? n.tags.indexOf(ftag) < 0 : n.tag !== ftag)) return true;
      if (query && (n.k === 'n' ? n.label.toLowerCase().indexOf(query) < 0 : ('#' + n.tag).indexOf(query) < 0)) return true;
      return false;
    }
    function colors() {
      col = { soma: cssv(canvas, '--accent'), axon: cssv(canvas, '--link'), text: cssv(canvas, '--text'), muted: cssv(canvas, '--muted'), bg: cssv(canvas, '--paper') };
    }
    function size() {
      var r = canvas.getBoundingClientRect(), w = r.width || canvas.clientWidth || 600, h = r.height || canvas.clientHeight || 300;
      if (w === W && h === H) return;
      var sx = W ? w / W : 1, sy = H ? h / H : 1;
      W = w; H = h; canvas.width = W * dpr; canvas.height = H * dpr;
      nodes.forEach(function (n) {
        if (n.placed) { n.x *= sx; n.y *= sy; }
        else {
          var a = n.seed * 6.283, rr = Math.sqrt(hash(n.label + 'r')) * .8;
          n.x = W / 2 + Math.cos(a) * W * .38 * rr; n.y = H / 2 + Math.sin(a) * H * .36 * rr; n.placed = true;
        }
      });
      alpha = Math.max(alpha, .5);
    }
    function toWorld(px, py) { return [(px - view.x) / view.k, (py - view.y) / view.k]; }
    function zoomAt(px, py, f) {
      var k = Math.max(.5, Math.min(4, view.k * f)), w = toWorld(px, py);
      view.k = k; view.x = px - w[0] * k; view.y = py - w[1] * k;
    }
    function resetView() { view = { k: 1, x: 0, y: 0 }; }

    /* ---- simulation --------------------------------------------------- */
    function step() {
      var n = nodes.length, cx = W / 2, cy = H / 2, rx = W * .46, ry = H * .45, k = Math.max(500, (W * H) / (n + 4) * .9);
      for (var i = 0; i < n; i++) {
        var a = nodes[i];
        for (var j = i + 1; j < n; j++) {
          var b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + .5, d = Math.sqrt(d2), f = k / d2 * alpha * 1.3;
          if (d < 260) { a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; }
        }
      }
      var L = Math.max(30, Math.min(110, Math.sqrt(W * H / (n + 2)) * .55));
      edges.forEach(function (e) {
        var dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var f = (d - (e.k === 'l' ? L : L * .8)) * (e.k === 'l' ? .012 : .008) * alpha;
        e.a.vx += dx / d * f; e.a.vy += dy / d * f; e.b.vx -= dx / d * f; e.b.vy -= dy / d * f;
      });
      nodes.forEach(function (p) {
        p.vx += (cx - p.x) * .0016 * alpha; p.vy += (cy - p.y) * .0016 * alpha;
        var ex = (p.x - cx) / rx, ey = (p.y - cy) / ry, e = ex * ex + ey * ey;
        if (e > 1) { p.vx -= (p.x - cx) * (e - 1) * .06; p.vy -= (p.y - cy) * (e - 1) * .06; }
        if (p === drag) return;
        p.vx *= .82; p.vy *= .82; p.x += p.vx; p.y += p.vy;
        p.x = Math.max(8, Math.min(W - 8, p.x)); p.y = Math.max(8, Math.min(H - 8, p.y));
      });
      alpha *= .985; if (alpha < .004) alpha = 0;
    }

    /* ---- drawing ------------------------------------------------------ */
    function curve(e, u) {
      var ax = e.a.x, ay = e.a.y, bx = e.b.x, by = e.b.y, mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var cx = mx - dy / d * e.bend, cy = my + dx / d * e.bend;
      if (u === undefined) return [cx, cy];
      var v = 1 - u; return [v * v * ax + 2 * v * u * cx + u * u * bx, v * v * ay + 2 * v * u * cy + u * u * by];
    }
    function brain() {
      var cx = W / 2, cy = H / 2, rx = W * .44, ry = H * .42;
      ctx.save(); ctx.globalAlpha = .22; ctx.strokeStyle = col.soma; ctx.lineWidth = 1.2; ctx.setLineDash([]);
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.ellipse(cx + s * rx * .36, cy - ry * .04, rx * .66, ry * .92, 0, 0, 6.2832); ctx.stroke(); });
      ctx.beginPath(); ctx.ellipse(cx, cy + ry * .93, rx * .26, ry * .12, 0, 0, 6.2832); ctx.stroke();
      ctx.globalAlpha = .12;
      for (var i = 0; i < 9; i++) {
        var y = cy - ry * .7 + i * ry * .17;
        [-1, 1].forEach(function (s) {
          ctx.beginPath();
          for (var x = 0; x <= 1; x += .05) { var px = cx + s * (rx * .08 + x * rx * .7), py = y + Math.sin(x * 9 + i * 1.7) * ry * .035; x ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
          ctx.stroke();
        });
      }
      ctx.restore();
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.setTransform(dpr * view.k, 0, 0, dpr * view.k, dpr * view.x, dpr * view.y);
      brain();
      var animate = R.fxOn() && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      var hot = {};
      if (hover) { hot[hover.label] = 1; edges.forEach(function (e) { if (e.a === hover) hot[e.b.label] = 1; if (e.b === hover) hot[e.a.label] = 1; }); }
      edges.forEach(function (e) {
        var on = hover && (e.a === hover || e.b === hover), c = curve(e), fo = off(e.a) || off(e.b);
        ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.quadraticCurveTo(c[0], c[1], e.b.x, e.b.y);
        if (e.k === 'l') { ctx.setLineDash([]); ctx.strokeStyle = col.axon; ctx.lineWidth = on ? 2.4 : 1.4; ctx.globalAlpha = fo ? .06 : (hover && !on ? .15 : .75); }
        else { ctx.setLineDash([3, 4]); ctx.strokeStyle = col.muted; ctx.lineWidth = 1; ctx.globalAlpha = fo ? .03 : (hover && !on ? .07 : .35); }
        ctx.stroke(); ctx.setLineDash([]);
        if (animate && !fo && (e.k === 'l' || on)) {
          var p = curve(e, (t * (e.k === 'l' ? .22 : .12) + e.ph) % 1);
          ctx.globalAlpha = 1; ctx.fillStyle = e.k === 'l' ? col.axon : col.soma; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(p[0], p[1], e.k === 'l' ? 2.2 : 1.6, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0;
        }
      });
      nodes.forEach(function (n) {
        var dim = (hover && !hot[n.label]) || off(n), a = dim ? .25 : 1;
        if (n.k === 'n') {
          var pulse = animate ? Math.sin(t * 2 + n.seed * 9) * .5 + .5 : 0, r = n.r + (n === hover ? 2 : 0);
          ctx.strokeStyle = col.soma; ctx.lineWidth = 1;
          for (var i = 0; i < 7; i++) {
            var an = n.seed * 6.28 + i * 6.2832 / 7, l = r * (1.5 + hash(n.id + i) * 1.2);
            ctx.globalAlpha = dim ? .25 : .55; ctx.beginPath();
            ctx.moveTo(n.x + Math.cos(an) * r, n.y + Math.sin(an) * r); ctx.lineTo(n.x + Math.cos(an) * (r + l), n.y + Math.sin(an) * (r + l)); ctx.stroke();
          }
          ctx.globalAlpha = a; ctx.shadowColor = col.soma; ctx.shadowBlur = 6 + pulse * 10; ctx.fillStyle = col.soma;
          ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0;
          ctx.fillStyle = col.bg; ctx.beginPath(); ctx.arc(n.x, n.y, r * .38, 0, 6.2832); ctx.fill();
          if (n.center) { ctx.strokeStyle = col.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.x, n.y, r + 3, 0, 6.2832); ctx.stroke(); }
        } else {
          ctx.globalAlpha = a; ctx.fillStyle = col.muted; ctx.beginPath();
          ctx.moveTo(n.x, n.y - n.r - 1); ctx.lineTo(n.x + n.r + 1, n.y); ctx.lineTo(n.x, n.y + n.r + 1); ctx.lineTo(n.x - n.r - 1, n.y); ctx.closePath(); ctx.fill();
        }
        if (!mini && (n === hover || (nodes.length <= 30 && !dim) || n.center || (query && !dim))) {
          ctx.globalAlpha = a; ctx.font = (n === hover ? 'bold ' : '') + (n.k === 't' ? '11px' : '12px') + ' monospace';
          ctx.fillStyle = n.k === 't' ? col.muted : col.text; ctx.textAlign = 'center';
          ctx.fillText(n.label.length > 26 && n !== hover ? n.label.slice(0, 25) + '\u2026' : n.label, n.x, n.y + n.r + 15);
        }
      });
      ctx.globalAlpha = 1;
    }
    function frame(ts) { t = ts / 1000; if (alpha > 0 || drag) step(); draw(); raf = requestAnimationFrame(frame); }

    /* ---- interaction -------------------------------------------------- */
    function pos(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function pick(px, py) {
      var w = toWorld(px, py), best = null, bd = 1e9;
      nodes.forEach(function (n) { var d = Math.hypot(n.x - w[0], n.y - w[1]); if (d < n.r + (mini ? 6 : 9) / view.k && d < bd) { bd = d; best = n; } });
      return best;
    }
    function showTip(n, px, py) {
      if (!tip) return;
      if (!n || mini) { tip.hidden = true; return; }
      tip.textContent = '';
      var b = document.createElement('b'); b.textContent = n.label; tip.appendChild(b);
      if (n.k === 'n') { var s = document.createElement('div'); s.textContent = n.date + (n.tags.length ? ' \u00b7 ' + n.tags.map(function (x) { return '#' + x; }).join(' ') : ''); tip.appendChild(s); }
      tip.hidden = false; tip.style.left = Math.min(px + 14, W - 200) + 'px'; tip.style.top = (py + 14) + 'px';
    }
    canvas.addEventListener('pointermove', function (e) {
      var p = pos(e);
      if (drag) { var w = toWorld(p[0], p[1]); drag.x = w[0]; drag.y = w[1]; moved = true; alpha = Math.max(alpha, .25); return; }
      if (panning) { view.x = panning.vx + (p[0] - panning.px); view.y = panning.vy + (p[1] - panning.py); moved = true; return; }
      hover = pick(p[0], p[1]);
      canvas.style.cursor = hover && hover.url ? 'pointer' : (full ? 'grab' : 'default');
      showTip(hover, p[0], p[1]);
    });
    canvas.addEventListener('pointerleave', function () { hover = null; showTip(null); });
    canvas.addEventListener('pointerdown', function (e) {
      var p = pos(e), n = pick(p[0], p[1]); moved = false;
      if (mini || e.pointerType !== 'mouse') return;
      if (n) drag = n; else if (full) panning = { px: p[0], py: p[1], vx: view.x, vy: view.y };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointerup', function (e) {
      var p = pos(e), n = drag || pick(p[0], p[1]);
      if (drag || panning) canvas.releasePointerCapture(e.pointerId);
      drag = null; panning = null;
      if (n && !moved && n.url) location.href = ROOT + n.url;
      else if (!n && mini && !moved && canvas.dataset.href) location.href = canvas.dataset.href;
    });
    if (full) {
      canvas.addEventListener('wheel', function (e) {
        if (!(e.ctrlKey || e.metaKey || document.fullscreenElement)) return;
        e.preventDefault(); var p = pos(e); zoomAt(p[0], p[1], e.deltaY < 0 ? 1.15 : 1 / 1.15);
      }, { passive: false });
      canvas.addEventListener('dblclick', function (e) { var p = pos(e); if (!pick(p[0], p[1])) zoomAt(p[0], p[1], 1.5); });
      tip = document.createElement('div'); tip.className = 'neuro-tip'; tip.hidden = true; wrap.appendChild(tip);

      var tools = document.createElement('div'); tools.className = 'neuro-tools';
      var input = document.createElement('input'); input.type = 'search'; input.placeholder = 'find note\u2026'; input.setAttribute('aria-label', 'Find a note on the map');
      function mkbtn(txt, label, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', fn); tools.appendChild(b); }
      tools.appendChild(input);
      mkbtn('+', 'Zoom in', function () { zoomAt(W / 2, H / 2, 1.3); });
      mkbtn('\u2212', 'Zoom out', function () { zoomAt(W / 2, H / 2, 1 / 1.3); });
      mkbtn('\u2302', 'Reset view', function () { resetView(); alpha = .6; });
      mkbtn('\u26f6', 'Fullscreen', function () {
        if (document.fullscreenElement) document.exitFullscreen(); else if (wrap.requestFullscreen) wrap.requestFullscreen();
      });
      wrap.appendChild(tools);
      input.addEventListener('input', function () { query = input.value.trim().toLowerCase(); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { var m = nodes.filter(function (n) { return n.k === 'n' && !off(n); })[0]; if (m) location.href = ROOT + m.url; }
      });
    }
    document.addEventListener('tagfilter', function (e) { ftag = e.detail; });
    document.addEventListener('fullscreenchange', function () { setTimeout(function () { W = 0; size(); }, 60); });

    colors(); document.addEventListener('themechange', colors);
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas);
    window.addEventListener('resize', size); size(); raf = requestAnimationFrame(frame);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { if (!raf) raf = requestAnimationFrame(frame); } else { cancelAnimationFrame(raf); raf = 0; } });
      }).observe(canvas);
    }
  };

  R.$$('canvas[data-neuro]').forEach(function (c) {
    R.NeuroMap(c, { mode: c.dataset.neuro, center: c.dataset.center, root: R.ROOT });
  });
})();

/* reader tools: palettes, serif text, focus mode, copy link, back to top, resume position */
(function () {
  var root = document.documentElement;
  function get(k, d) { try { return localStorage.getItem('retro:' + k) || d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem('retro:' + k, v); } catch (e) {} }

  function choice(label, key, options) {
    var box = document.querySelector('#settings');
    if (!box) return;
    var field = document.createElement('fieldset'), sel = document.createElement('select');
    field.innerHTML = '<legend>' + label + '</legend>';
    sel.setAttribute('aria-label', label);
    options.forEach(function (o) { sel.add(new Option(o[1], o[0])); });
    function apply() { root.setAttribute('data-' + key, sel.value); }
    sel.value = get(key, options[0][0]);
    sel.onchange = function () { set(key, sel.value); apply(); document.dispatchEvent(new Event('themechange')); };
    apply();
    field.appendChild(sel);
    box.insertBefore(field, box.querySelector('#help-btn'));
  }
  choice('Colors', 'palette', [['section', 'By section'], ['nord', 'Nord'], ['sepia', 'Sepia'], ['forest', 'Forest'], ['contrast', 'High contrast']]);
  choice('Font', 'reading', [['sans', 'Sans'], ['serif', 'Serif']]);
  document.dispatchEvent(new Event('themechange'));

  var bar = document.createElement('div');
  bar.className = 'float-tools';
  document.body.appendChild(bar);
  function button(text, title, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.title = title; b.setAttribute('aria-label', title);
    b.onclick = function () { fn(b); };
    bar.appendChild(b);
    return b;
  }
  function focus() { root.toggleAttribute('data-focus'); }
  function flash(b, text) { var old = b.textContent; b.textContent = text; setTimeout(function () { b.textContent = old; }, 1500); }
  button('◱', 'Focus mode (f)', focus);
  button('🔗', 'Copy page link', function (b) {
    if (!navigator.clipboard) return flash(b, '✗');
    navigator.clipboard.writeText(location.href).then(function () { flash(b, '✓'); }, function () { flash(b, '✗'); });
  });
  var top = button('↑', 'Back to top', function () { window.scrollTo(0, 0); });

  var key = 'pos:' + location.pathname, post = document.querySelector('.post-aside');
  var saved = +get(key, '0');
  if (post && saved > 600 && !location.hash) {
    var resume = button('Resume', 'Continue where you stopped', function () { window.scrollTo(0, saved); resume.remove(); });
  }
  var timer;
  function onScroll() {
    top.hidden = window.scrollY < 400;
    clearTimeout(timer);
    if (post) timer = setTimeout(function () { set(key, String(Math.round(window.scrollY))); }, 400);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  top.hidden = window.scrollY < 400;

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'f') focus();
    if (e.key === 'Escape') root.removeAttribute('data-focus');
  });
})();

/* Python playground: Pyodide in a web worker, downloaded only on first Run */
(function () {
  var CDN = 'https://cdn.jsdelivr.net/pyodide/v314.0.3/full/';
  var WORKER = [
    'import { loadPyodide } from "' + CDN + 'pyodide.mjs";',
    'const ready = loadPyodide();',
    'onmessage = async (e) => {',
    '  const send = (text) => postMessage({ text });',
    '  try {',
    '    const py = await ready;',
    '    py.setStdout({ batched: send }); py.setStderr({ batched: send });',
    '    await py.loadPackagesFromImports(e.data);',
    '    postMessage({ started: true });',
    '    const globals = py.toPy({ __name__: "__main__" });',
    '    try { await py.runPythonAsync(e.data, { globals }); } finally { globals.destroy(); }',
    '  } catch (err) { send(String(err.message || err)); }',
    '  postMessage({ done: true });',
    '};'
  ].join('\n');
  var worker = null, active = null;

  function el(tag, text, cls) { var n = document.createElement(tag); n.textContent = text || ''; if (cls) n.className = cls; return n; }
  function finish(note) {
    if (!active) return;
    if (note) active.out.textContent += note + '\n';
    else if (!active.out.textContent) active.out.textContent = '(finished, no output)';
    active.run.disabled = false; active.stop.hidden = true; active.status.textContent = '';
    active = null;
  }
  function kill(note) { if (worker) worker.terminate(); worker = null; finish(note); }
  function start(ui) {
    if (active) kill('Stopped: another block was run.');
    active = ui;
    ui.out.hidden = false; ui.out.textContent = ''; ui.run.disabled = true; ui.stop.hidden = false;
    ui.status.textContent = worker ? 'Running…' : 'Loading Python (first run takes a while)…';
    if (!worker) {
      var url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
      worker = new Worker(url, { type: 'module' });
      worker.onerror = function () { kill('Could not load Python. Check your connection.'); };
      worker.onmessage = function (e) {
        if (!active) return;
        if (e.data.started) active.status.textContent = 'Running…';
        if (e.data.text !== undefined && active.out.textContent.length < 20000) active.out.textContent += e.data.text + '\n';
        if (e.data.done) finish();
      };
    }
    worker.postMessage(ui.code.value);
  }

  document.querySelectorAll('.codeblock code.language-python').forEach(function (source) {
    var block = source.closest('.codeblock');
    var open = el('button', 'Try it');
    open.type = 'button';
    block.querySelector('.btns').appendChild(open);
    open.onclick = function () {
      open.disabled = true;
      var box = el('div', '', 'runner');
      var ui = { code: el('textarea'), out: el('pre'), run: el('button', 'Run'), stop: el('button', 'Stop'), status: el('span') };
      ui.code.value = source.textContent;
      ui.code.rows = Math.min(24, Math.max(8, ui.code.value.split('\n').length + 1));
      ui.code.spellcheck = false;
      ui.code.setAttribute('aria-label', 'Python code (Ctrl+Enter runs it)');
      ui.out.hidden = ui.stop.hidden = true;
      ui.out.setAttribute('aria-live', 'polite');
      ui.run.type = ui.stop.type = 'button';
      ui.run.onclick = function () { start(ui); };
      ui.stop.onclick = function () { kill('Stopped.'); };
      ui.code.onkeydown = function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (!ui.run.disabled) start(ui); }
      };
      box.append(ui.code, ui.run, ui.stop, ui.status, ui.out);
      block.after(box);
      ui.code.focus();
    };
    if (document.body.textContent.indexOf('Python playground') > -1) open.click();
  });
})();

/* Shell playground: just-bash (a bash simulator) in a web worker with an in-memory file system */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var LIB = new URL('../static/shell/just-bash.js', script.src).href;
  var WORKER = [
    'import { Bash } from "' + LIB + '";',
    'const shell = new Bash();',
    'onmessage = async (e) => {',
    '  try { const r = await shell.exec(e.data); postMessage(r.stdout + r.stderr + (r.exitCode ? "[exit " + r.exitCode + "]" : "")); }',
    '  catch (err) { postMessage(String(err.message || err)); }',
    '};'
  ].join('\n');

  function el(tag, text, cls) { var n = document.createElement(tag); n.textContent = text || ''; if (cls) n.className = cls; return n; }
  var sel = '.codeblock code.language-bash, .codeblock code.language-sh, .codeblock code.language-shell, .codeblock code.language-zsh';
  document.querySelectorAll(sel).forEach(function (source) {
    var block = source.closest('.codeblock');
    var zsh = source.classList.contains('language-zsh');
    var open = el('button', zsh ? 'Try in bash' : 'Try it');
    open.type = 'button';
    block.querySelector('.btns').appendChild(open);
    open.onclick = function () {
      open.disabled = true;
      var worker = null, timer = null;
      var box = el('div', '', 'runner'), code = el('textarea'), out = el('pre');
      var run = el('button', 'Run'), reset = el('button', 'Stop and reset'), note = el('span', 'Simulated bash. Files are temporary.' + (zsh ? ' zsh-only syntax may fail.' : ''));
      code.value = source.textContent;
      code.rows = Math.min(24, Math.max(6, code.value.split('\n').length + 1));
      code.spellcheck = false;
      code.setAttribute('aria-label', 'Shell commands (Ctrl+Enter runs them)');
      out.hidden = true; out.setAttribute('aria-live', 'polite');
      run.type = reset.type = 'button';
      function stop(message) {
        clearTimeout(timer);
        if (worker) worker.terminate();
        worker = null; run.disabled = false; out.hidden = false; out.textContent = message;
      }
      function start() {
        if (run.disabled) return;
        run.disabled = true; out.hidden = false; out.textContent = 'Running…';
        if (!worker) {
          var url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
          worker = new Worker(url, { type: 'module' });
          worker.onerror = function () { stop('Could not load the shell.'); };
          worker.onmessage = function (e) {
            clearTimeout(timer); run.disabled = false;
            out.textContent = e.data.slice(0, 20000) || '(finished, no output)';
          };
        }
        timer = setTimeout(function () { stop('Stopped after 20 seconds. The shell was reset.'); }, 20000);
        worker.postMessage(code.value);
      }
      run.onclick = start;
      reset.onclick = function () { stop('Shell reset.'); };
      code.onkeydown = function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); start(); } };
      box.append(code, run, reset, note, out);
      block.after(box);
    };
    if (document.title.indexOf('Shell playground') > -1) open.click();
  });
})();

/* boot: settings popover, shortcuts dialog, keyboard shortcuts, comments theme sync */
(function () {
  'use strict';
  var R = window.Retro, $ = R.$;

  /* quick theme button */
  var tb = $('#theme-btn'); if (tb) tb.addEventListener('click', R.toggleTheme);

  /* settings popover */
  var sbtn = $('#settings-btn'), pop = $('#settings');
  if (sbtn && pop) {
    sbtn.addEventListener('click', function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; sbtn.setAttribute('aria-expanded', String(!pop.hidden)); });
    document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target) && e.target !== sbtn) pop.hidden = true; });
    R.$$('input[name="theme"]', pop).forEach(function (i) { i.addEventListener('change', function () { R.setTheme(i.value); }); });
    var fx = $('input[name="fx"]', pop); if (fx) fx.addEventListener('change', function () { R.setFx(fx.checked); });
    R.$$('[data-size]', pop).forEach(function (b) {
      b.addEventListener('click', function () {
        var s = b.dataset.size, cur = parseFloat(R.store.get('scale', '1')) || 1;
        R.setScale(s === 'reset' ? 1 : cur + (s === 'up' ? .1 : -.1));
      });
    });
  }
  R.syncSettings();

  /* keyboard shortcuts dialog */
  var help = $('#help');
  R.openHelp = function () { if (help) help.hidden = false; };
  if (help) help.addEventListener('click', function (e) { if (e.target === help) help.hidden = true; });

  R.randomDoc = function () {
    var idx = window.SEARCH_INDEX || [];
    if (idx.length) location.href = R.ROOT + idx[Math.floor(Math.random() * idx.length)].u;
  };
  var hb = $('#help-btn'); if (hb) hb.addEventListener('click', function () { if (pop) pop.hidden = true; R.openHelp(); });
  var rb = $('#random-btn'); if (rb) rb.addEventListener('click', R.randomDoc);

  /* "g" then a key: g h home, g t tags, g a archive */
  var gWait = 0;
  var nav = { h: 'index.html', t: 'tags/index.html', a: 'archive.html', n: 'notes/index.html', c: 'coding/index.html', b: 'blog/index.html', u: 'tutorials/index.html' };

  document.addEventListener('keydown', function (e) {
    var tag = e.target.tagName;
    if (e.key === 'Escape') {
      R.closeSearch && R.closeSearch();
      ['#help', '#lightbox', '#settings'].forEach(function (s) { var el = $(s); if (el) el.hidden = true; });
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (gWait && Date.now() - gWait < 1200) {
      gWait = 0;
      if (nav[e.key]) { location.href = R.ROOT + nav[e.key]; e.preventDefault(); }
      return;
    }
    switch (e.key) {
      case '/': e.preventDefault(); R.openSearch(); break;
      case 't': R.toggleTheme(); break;
      case 'r': R.randomDoc(); break;
      case '?': R.openHelp(); break;
      case 'g': gWait = Date.now(); break;
      case 'j': R.moveEntry && R.moveEntry(1); break;
      case 'k': R.moveEntry && R.moveEntry(-1); break;
      case 'Enter': if (R.openEntry && R.openEntry()) e.preventDefault(); break;
    }
  });

  /* keep the giscus comment widget in sync with our theme */
  function giscusTheme() {
    var f = $('iframe.giscus-frame'); if (!f) return;
    f.contentWindow.postMessage({ giscus: { setConfig: { theme: R.root.dataset.mode === 'dark' ? 'dark' : 'light' } } }, 'https://giscus.app');
  }
  document.addEventListener('themechange', giscusTheme);
})();
