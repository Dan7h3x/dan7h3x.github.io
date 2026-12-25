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
    var ftag = window.__ftag || null, showTags = true;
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
    // one mind per category: its own posts, plus faded "ghosts" of linked posts elsewhere
    if (o.cat) {
      var own = {}, near = {};
      src.forEach(function (n) { if (n.cat === o.cat) own[n.id] = true; });
      if (!mini) G.links.forEach(function (l) {
        if (own[l[0]]) near[l[1]] = true;
        if (own[l[1]]) near[l[0]] = true;
      });
      src = src.filter(function (n) { return own[n.id] || near[n.id]; });
    }
    var byId = {};
    src.forEach(function (n) {
      var d = { ghost: !!o.cat && n.cat !== o.cat, k: 'n', cat: n.cat, id: n.id, label: n.title, url: n.url, tags: n.tags, date: n.date, x: 0, y: 0, vx: 0, vy: 0, deg: 0, seed: hash(n.id), center: n.id === o.center };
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
      if (a && b) { edges.push({ a: a, b: b, k: 'l', bend: 34, ph: hash(l[1] + l[0]) }); a.deg++; b.deg++; }
    });
    src.forEach(function (n) {
      n.tags.forEach(function (x) {
        if (tagNode[x]) { edges.push({ a: byId[n.id], b: tagNode[x], k: 't', bend: (hash(n.id + x) - .5) * 30, ph: hash(x + n.id) }); byId[n.id].deg += .3; }
      });
    });
    nodes.forEach(function (n) { n.r = n.k === 'n' ? (mini ? 3 : 4.5) + Math.min(n.deg, 6) * (mini ? .5 : 1.1) : (mini ? 1.5 : 3); });

    if (!nodes.length) {
      canvas.insertAdjacentHTML('afterend', '<p class="empty">Nothing to map yet.</p>');
      canvas.style.display = 'none'; return;
    }

    /* ---- helpers ------------------------------------------------------ */
    function off(n) {
      if ((mini || !showTags) && n.k === 't') return true;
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
      var n = nodes.length, cx = W / 2, cy = H * .46, rx = Math.min(W * .4, H * .5), ry = Math.min(H * .28, W * .28), k = Math.max(500, (W * H) / (n + 4) * .9);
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
    var CAT = { tutorials: '#1c8ca6', notes: '#2f9e7e', coding: '#5b74d6', blog: '#9a6fc4', projects: '#b07d45' };
    var labels = [];
    function label(n, a) {
      ctx.font = (n === hover ? 'bold ' : '') + 12 / Math.sqrt(view.k) + 'px system-ui, sans-serif';
      var text = n.label.length > 28 && n !== hover ? n.label.slice(0, 27) + '\u2026' : n.label;
      var w = ctx.measureText(text).width, h = 14 / Math.sqrt(view.k), x = n.x - w / 2, y = n.y + n.r + 4;
      var clash = labels.some(function (b) { return x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]; });
      if (clash && n !== hover && !n.center) return;
      labels.push([x, y, w, h]);
      ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineWidth = 3; ctx.strokeStyle = col.bg; ctx.strokeText(text, n.x, y);
      ctx.fillStyle = n.k === 't' ? col.muted : col.text; ctx.fillText(text, n.x, y);
    }
    /* synapse: a bouton at the end of the axon, a small cleft, then the receiving cell */
    function synapse(e, firing) {
      var p = curve(e, .88), q = curve(e, 1), an = Math.atan2(q[1] - p[1], q[0] - p[0]), d = e.b.r + 6;
      var x = q[0] - Math.cos(an) * d, y = q[1] - Math.sin(an) * d;
      ctx.fillStyle = col.axon; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = col.axon; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 6, an - .9, an + .9); ctx.stroke();
      if (firing) { ctx.shadowColor = col.axon; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0; }
    }
    /* side view of a brain, drawn in a 200 x 160 box */
    var BRAIN = window.Path2D && [
      'M38 108C18 106 6 90 12 74C6 58 18 40 36 40C40 22 64 12 84 20C98 6 128 8 140 22C160 16 182 32 180 50C196 60 196 86 180 94C182 110 164 122 148 116C138 128 116 126 108 116C92 124 70 122 64 110C56 116 42 116 38 108Z',
      'M148 116C172 112 184 122 172 134C160 146 136 142 130 128',
      'M112 118C116 134 118 146 128 156M128 126C130 138 134 146 142 154',
      'M36 40C52 42 56 56 46 64M84 20C82 36 96 40 108 34M140 22C132 34 138 46 154 46M12 74C28 70 36 80 32 90M46 64C60 56 78 64 76 78C74 92 90 96 100 88M108 34C106 52 122 60 138 56C152 52 166 62 160 76M100 88C116 82 130 88 130 100M180 94C166 96 156 90 158 82M64 110C62 98 50 94 44 98',
      'M140 130C150 134 162 134 170 128M138 136C148 141 158 141 166 136'
    ].map(function (d) { return new Path2D(d); });
    function brain() {
      if (!BRAIN) return;
      var k = Math.min(W / 196, H / 164);
      ctx.save(); ctx.translate(W / 2 - 96 * k, H / 2 - 82 * k); ctx.scale(k, k);
      ctx.fillStyle = col.soma; ctx.globalAlpha = .07; ctx.fill(BRAIN[0]);
      ctx.strokeStyle = col.soma; ctx.lineCap = 'round';
      BRAIN.forEach(function (path, i) { ctx.globalAlpha = i === 3 || i === 4 ? .2 : .42; ctx.lineWidth = (i === 3 || i === 4 ? 1.4 : 2.2) / k; ctx.stroke(path); });
      ctx.restore();
    }
    /* neuron: branching dendrites around a slightly irregular soma */
    function neuron(n, r, tone, a) {
      ctx.strokeStyle = tone; ctx.fillStyle = tone; ctx.lineCap = 'round'; ctx.globalAlpha = a * .75;
      for (var i = 0; i < 6; i++) {
        var an = n.seed * 6.28 + i * 1.047 + (hash(n.id + 'a' + i) - .5) * .6, len = r * (1.5 + hash(n.id + 'l' + i));
        var mx = n.x + Math.cos(an) * (r + len * .55), my = n.y + Math.sin(an) * (r + len * .55);
        ctx.lineWidth = Math.max(1, r * .28); ctx.beginPath(); ctx.moveTo(n.x, n.y);
        ctx.quadraticCurveTo(n.x + Math.cos(an + .35) * r * 1.4, n.y + Math.sin(an + .35) * r * 1.4, mx, my); ctx.stroke();
        ctx.lineWidth = .9;
        [-.55, .5].forEach(function (f) {
          var tx = mx + Math.cos(an + f) * len * .55, ty = my + Math.sin(an + f) * len * .55;
          ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
        });
      }
      ctx.globalAlpha = a; ctx.beginPath();
      for (var j = 0; j <= 8; j++) {
        var t0 = j / 8 * 6.2832, rr = r * (1.05 + (hash(n.id + 's' + (j % 8)) - .5) * .5);
        var x = n.x + Math.cos(t0) * rr, y = n.y + Math.sin(t0) * rr;
        if (j) ctx.quadraticCurveTo(n.x + Math.cos(t0 - .39) * r * 1.3, n.y + Math.sin(t0 - .39) * r * 1.3, x, y); else ctx.moveTo(x, y);
      }
      ctx.fill();
      ctx.fillStyle = col.bg; ctx.beginPath(); ctx.arc(n.x, n.y, r * .42, 0, 6.2832); ctx.fill();
      ctx.fillStyle = tone; ctx.beginPath(); ctx.arc(n.x + r * .08, n.y - r * .06, r * .16, 0, 6.2832); ctx.fill();
    }
    function fit() {
      var on = nodes.filter(function (n) { return !off(n); });
      if (!on.length) return;
      var xs = on.map(function (n) { return n.x; }), ys = on.map(function (n) { return n.y; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var k = Math.max(.5, Math.min(2.5, (W - 100) / (x1 - x0 || 1), (H - 100) / (y1 - y0 || 1)));
      view = { k: k, x: W / 2 - (x0 + x1) / 2 * k, y: H / 2 - (y0 + y1) / 2 * k };
    }
    function draw() {
      labels = [];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.setTransform(dpr * view.k, 0, 0, dpr * view.k, dpr * view.x, dpr * view.y);
      brain();
      var animate = R.fxOn() && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      var hot = {};
      if (hover) { hot[hover.label] = 1; edges.forEach(function (e) { if (e.a === hover) hot[e.b.label] = 1; if (e.b === hover) hot[e.a.label] = 1; }); }
      edges.forEach(function (e) {
        if ((mini || !showTags) && e.k === 't') return;
        var on = hover && (e.a === hover || e.b === hover), c = curve(e), fo = off(e.a) || off(e.b);
        ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.quadraticCurveTo(c[0], c[1], e.b.x, e.b.y);
        if (e.k === 'l') { ctx.setLineDash([]); ctx.strokeStyle = col.axon; ctx.lineWidth = on ? 2.4 : 1.4; ctx.globalAlpha = fo ? .06 : (hover && !on ? .15 : .75); }
        else { ctx.setLineDash([3, 4]); ctx.strokeStyle = col.muted; ctx.lineWidth = 1; ctx.globalAlpha = fo ? .03 : (hover && !on ? .07 : .35); }
        ctx.stroke(); ctx.setLineDash([]);
        if (e.k === 'l' && !mini) {
          ctx.lineWidth = on ? 6 : 4.5; ctx.lineCap = 'round';
          for (var u = .22; u < .72; u += .14) {
            var m0 = curve(e, u), m1 = curve(e, u + .07);
            ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
          }
          synapse(e, animate && !fo && (t * .22 + e.ph) % 1 > .88);
        }
        if (animate && !fo && (e.k === 'l' || on)) {
          var p = curve(e, (t * (e.k === 'l' ? .22 : .12) + e.ph) % 1);
          ctx.globalAlpha = 1; ctx.fillStyle = e.k === 'l' ? col.axon : col.soma; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(p[0], p[1], e.k === 'l' ? 2.2 : 1.6, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0;
        }
      });
      nodes.forEach(function (n) {
        if ((mini || !showTags) && n.k === 't') return;
        var dim = (hover && !hot[n.label]) || off(n), a = dim ? .25 : 1;
        if (n.k === 'n') {
          var pulse = animate ? Math.sin(t * 2 + n.seed * 9) * .5 + .5 : 0, r = (n.r + (n === hover ? 2 : 0)) * (mini ? 1 : 1.35);
          var tone = CAT[n.cat] || col.soma;
          ctx.shadowColor = tone; ctx.shadowBlur = 4 + pulse * 8;
          neuron(n, n.ghost ? r * .7 : r, tone, n.ghost ? a * .4 : a); ctx.shadowBlur = 0;
          if (n.center) { ctx.strokeStyle = col.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.x, n.y, r + 3, 0, 6.2832); ctx.stroke(); }
        } else {
          ctx.globalAlpha = a; ctx.fillStyle = col.muted; ctx.beginPath();
          ctx.moveTo(n.x, n.y - n.r - 1); ctx.lineTo(n.x + n.r + 1, n.y); ctx.lineTo(n.x, n.y + n.r + 1); ctx.lineTo(n.x - n.r - 1, n.y); ctx.closePath(); ctx.fill();
        }
        if (!mini && (n === hover || ((nodes.length <= 30 || n.deg >= 3 || view.k >= 1.6) && !dim) || n.center || (query && !dim))) {
          if (!n.ghost || n === hover) label(n, a);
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
      if (mini) return;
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
      canvas.style.touchAction = 'none';
      var touches = new Map(), gap = 0;
      canvas.addEventListener('pointerdown', function (e) { touches.set(e.pointerId, pos(e)); });
      canvas.addEventListener('pointermove', function (e) {
        if (!touches.has(e.pointerId)) return;
        touches.set(e.pointerId, pos(e));
        if (touches.size !== 2) return;
        var t2 = Array.from(touches.values()), d = Math.hypot(t2[0][0] - t2[1][0], t2[0][1] - t2[1][1]);
        drag = null; panning = null; moved = true;
        if (gap) zoomAt((t2[0][0] + t2[1][0]) / 2, (t2[0][1] + t2[1][1]) / 2, d / gap);
        gap = d;
      });
      ['pointerup', 'pointercancel'].forEach(function (ev) {
        canvas.addEventListener(ev, function (e) { touches.delete(e.pointerId); gap = 0; });
      });
      canvas.addEventListener('pointercancel', function () { drag = null; panning = null; });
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
      mkbtn('\u25a3', 'Fit to view', fit);
      mkbtn('#', 'Show or hide tags', function () { showTags = !showTags; hover = null; });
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
    R.NeuroMap(c, { mode: c.dataset.neuro, center: c.dataset.center, cat: c.dataset.cat, root: R.ROOT });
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
  function ico(d) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  function button(text, title, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.innerHTML = text; b.title = title; b.setAttribute('aria-label', title);
    b.onclick = function () { fn(b); };
    bar.appendChild(b);
    return b;
  }
  function focus() { root.toggleAttribute('data-focus'); }
  function flash(b, text) { var old = b.innerHTML; b.textContent = text; setTimeout(function () { b.innerHTML = old; }, 1500); }
  button(ico('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'), 'Focus mode (f)', focus);
  button(ico('M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1'), 'Copy page link', function (b) {
    if (!navigator.clipboard) return flash(b, '✗');
    navigator.clipboard.writeText(location.href).then(function () { flash(b, '✓'); }, function () { flash(b, '✗'); });
  });
  var top = button(ico('M12 20V5M5 12l7-7 7 7'), 'Back to top', function () { window.scrollTo(0, 0); });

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

/* keep the current section visible in the swipeable menu on phones */
(function () {
  var cur = document.querySelector('.site-head nav a[aria-current]');
  if (cur) cur.parentNode.scrollLeft += cur.getBoundingClientRect().left - cur.parentNode.getBoundingClientRect().left - 40;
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
