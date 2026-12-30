/* =========================================================================
 * ESOD Method Explorer — dependency-free interactive module (v2, real scenes)
 * Part C deliverable for the ESOD course project page.
 *
 * Usage (multi-scene gallery with A's real reproduction outputs):
 *   link rel=stylesheet href=method-explorer.css
 *   div id="explorer"
 *   script src=scenes/real-scenes.js
 *   script src=method-explorer.js
 *   script: MethodExplorer.mount('#explorer', {
 *       scene: 'scene_01',
 *       scenes: ['scene_01','scene_02','scene_03','scene_04','scene_05','scene_06']
 *     });
 *   (see method-explorer/index.html or docs/handoff-for-D.md for the full snippet)
 * Options:
 *   scene            initial scene key or scene object
 *   scenes           optional array of scene keys/objects for the scene switcher
 *   assetRoot        optional prefix prepended to every scene's `base`
 *                    (use when the page lives outside the method-explorer folder)
 *   assetBase        legacy single-scene override of `base` (wins over assetRoot)
 *   autoplayInterval, startStep, autoplay, zoomLevel   as before
 *
 * API:
 *   api.next(), api.prev(), api.setStep(i), api.play(), api.pause(), api.reset(),
 *   api.setScene(keyOrObject), api.setZoomRegion({x,y,w,h,label}),
 *   api.setZoomLevel(2|3|4), api.getState(), api.destroy()
 *
 * The module still supports the historical placeholder scene manifest
 * (illustrative: true) — see placeholder-scene.js — but the default demo page
 * now loads A's real scenes scene_01–scene_06.
 * ========================================================================= */
(function (global) {
  'use strict';

  var VERSION = '2.0.0';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var instanceCounter = 0;

  var STEPS = [
    {
      id: 'original',
      rail: 'Original Image',
      title: 'Original Image',
      sentence: 'ESOD starts with the full image, where a pedestrian or a car may occupy only a few pixels.',
      detail: 'The Stem extracts features across the entire frame before ESOD selects regions for deeper processing.'
    },
    {
      id: 'heatmap',
      rail: 'Predicted Heatmap',
      title: 'Predicted Heatmap',
      sentence: 'ObjSeeker uses shallow features to estimate where objects are likely to appear.',
      detail: 'The heatmap has one eighth of the input width and height. Bright regions indicate high objectness across all classes.'
    },
    {
      id: 'patches',
      rail: 'Selected Patches',
      title: 'Selected Patches',
      sentence: 'AdaSlicer uses the heatmap to select feature patches around likely objects.',
      detail: 'The outlines show the retained regions projected onto the image. Slicing happens on the feature map.'
    },
    {
      id: 'detections',
      rail: 'Detection Results',
      title: 'Detection Results',
      sentence: 'The neck combines features from retained patches. SparseHead predicts boxes at likely object locations.',
      detail: 'A target may fall outside the patches or score below the 0.25 cutoff. Select a box to inspect its class and score.'
    }
  ];

  var VISDRONE_COLORS = {
    'car': '#ff4d6d',
    'pedestrian': '#00e5ff',
    'people': '#ffe14d',
    'motor': '#3ddc97',
    'bicycle': '#b388ff',
    'tricycle': '#ff9f43',
    'awning-tricycle': '#ff7ac6',
    'van': '#4f9cff',
    'truck': '#b6f35a',
    'bus': '#f1f5f9'
  };
  var CLASS_COLORS = ['#22d3ee', '#facc15', '#fb7185', '#a78bfa', '#34d399', '#fb923c', '#60a5fa', '#f472b6'];

  /* ---------------------------------------------------------------- utils */

  function resolveUrl(url, base) {
    if (!url) return '';
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(url) || /^(?:data|blob):/i.test(url) || url.charAt(0) === '/') {
      return url;
    }
    if (!base) return url;
    return base.replace(/\/?$/, '/') + url.replace(/^\.?\//, '');
  }

  function computeBase(scene, options) {
    if (options.assetBase !== undefined && options.assetBase !== null) {
      return String(options.assetBase);
    }
    var root = options.assetRoot ? String(options.assetRoot).replace(/\/?$/, '/') : '';
    var base = String(scene.base || '');
    return root ? root + base.replace(/^\//, '') : base;
  }

  function clamp(v, lo, hi) {
    return Math.min(Math.max(v, lo), hi);
  }

  function svgEl(name, attrs) {
    var node = document.createElementNS(SVG_NS, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    return node;
  }

  function hexToRgba(hex, alpha) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    if (h.length !== 6 || /[^0-9a-f]/i.test(h)) return 'rgba(34, 211, 238, ' + alpha + ')';
    var num = parseInt(h, 16);
    return 'rgba(' + ((num >> 16) & 255) + ', ' + ((num >> 8) & 255) + ', ' + (num & 255) + ', ' + alpha + ')';
  }

  function srcOf(value) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    return value.src || '';
  }

  function finiteBox(o) {
    if (!o || typeof o !== 'object') return null;
    var x = Number(o.x), y = Number(o.y), w = Number(o.w), h = Number(o.h);
    if (![x, y, w, h].every(isFinite) || w <= 0 || h <= 0) return null;
    return { x: x, y: y, w: w, h: h };
  }

  function fmtNum(v) {
    var n = Number(v);
    if (!isFinite(n)) return '';
    return String(Math.round(n * 1000) / 1000);
  }

  function supportsLuminanceMask() {
    try {
      return !!(global.CSS && global.CSS.supports &&
        (global.CSS.supports('mask-mode', 'luminance') || global.CSS.supports('-webkit-mask-source-type', 'luminance')));
    } catch (e) {
      return false;
    }
  }

  function resolveScene(options, registry) {
    var reg = registry || global.ESOD_SCENES || {};
    var s = options.scene;
    if (s && typeof s === 'object') return s;
    var name = typeof s === 'string' ? s : options.sceneName;
    if (name && reg[name]) return reg[name];
    if (!name) {
      var keys = Object.keys(reg);
      if (keys.length) return reg[keys[0]];
    }
    return null;
  }

  function sceneKey(raw, fallback) {
    return raw && (raw.name || raw.scene_id) ? (raw.name || raw.scene_id) : fallback;
  }

  function normalizeScene(raw, options) {
    var W = Number(raw.width) || 1600;
    var H = Number(raw.height) || 900;
    var base = computeBase(raw, options);

    var patches = [];
    (raw.patches || []).forEach(function (p, i) {
      if (!p || typeof p !== 'object') return;
      var b = finiteBox(p);
      if (!b) return;
      var label = p.label || p.name || ('Patch ' + (i + 1));
      patches.push({
        id: p.id || ('P' + (i + 1)),
        label: label,
        shortLabel: p.shortLabel || label,
        x: b.x, y: b.y, w: b.w, h: b.h,
        index: i
      });
    });

    var detections = [];
    (raw.detections || []).forEach(function (d, i) {
      if (!d || typeof d !== 'object') return;
      var b = finiteBox(d);
      if (!b) return;
      detections.push({
        id: d.id || ('D' + (i + 1)),
        label: String(d.label || d.category || 'object'),
        score: isFinite(Number(d.score)) ? Number(d.score) : null,
        x: b.x, y: b.y, w: b.w, h: b.h,
        index: i
      });
    });

    var renders = raw.renders || {};
    var statistics = null;
    if (raw.statistics && typeof raw.statistics === 'object') {
      var st = raw.statistics;
      var nums = ['objects', 'patch_count', 'area_ratio', 'covered', 'coverage', 'tp', 'fp', 'fn'].map(function (k) { return Number(st[k]); });
      if (nums.every(isFinite)) {
        statistics = {
          objects: Number(st.objects), patch_count: Number(st.patch_count), area_ratio: Number(st.area_ratio),
          covered: Number(st.covered), coverage: Number(st.coverage),
          tp: Number(st.tp), fp: Number(st.fp), fn: Number(st.fn)
        };
      }
    }

    var threshold = raw.display_threshold !== undefined && raw.display_threshold !== null && isFinite(Number(raw.display_threshold))
      ? Number(raw.display_threshold)
      : (statistics ? 0.25 : null);

    // default zoom focus: explicit `focus` box or A's zoom_xyxy rectangle
    var focus = null;
    if (raw.focus && typeof raw.focus === 'object') {
      var fb = finiteBox(raw.focus);
      if (fb) {
        focus = {
          x: fb.x, y: fb.y, w: fb.w, h: fb.h,
          cx: isFinite(Number(raw.focus.cx)) ? Number(raw.focus.cx) : fb.x + fb.w / 2,
          cy: isFinite(Number(raw.focus.cy)) ? Number(raw.focus.cy) : fb.y + fb.h / 2,
          label: raw.focus.label || 'Focus target',
          category: raw.focus.category || '',
          inside: raw.focus.inside,
          note: raw.focusNote || ''
        };
      }
    } else if (Array.isArray(raw.zoom_xyxy) && raw.zoom_xyxy.length === 4) {
      var arr = raw.zoom_xyxy.map(Number);
      if (arr.every(isFinite) && arr[2] > arr[0] && arr[3] > arr[1]) {
        focus = {
          x: arr[0], y: arr[1], w: arr[2] - arr[0], h: arr[3] - arr[1],
          cx: (arr[0] + arr[2]) / 2, cy: (arr[1] + arr[3]) / 2,
          label: raw.focusLabel || 'Focus target',
          category: '', inside: null,
          note: raw.focusNote || ''
        };
      }
    }

    var classColors = {};
    Object.keys(VISDRONE_COLORS).forEach(function (k) { classColors[k] = VISDRONE_COLORS[k]; });
    if (raw.classColors && typeof raw.classColors === 'object') {
      Object.keys(raw.classColors).forEach(function (k) { classColors[k] = raw.classColors[k]; });
    }

    return {
      raw: raw,
      name: sceneKey(raw, 'scene'),
      W: W, H: H,
      title: raw.title || raw.name || 'Scene',
      illustrative: !!raw.illustrative,
      badge: raw.badge || '',
      caption: raw.caption || '',
      note: raw.note || (raw.meta && raw.meta.note) || '',
      credit: raw.credit || '',
      imageId: raw.image_id || raw.imageId || '',
      runId: raw.run_id || raw.runId || '',
      threshold: threshold,
      statistics: statistics,
      original: raw.original || {},
      heatmap: raw.heatmap || {},
      patches: patches,
      detections: detections,
      focus: focus,
      focusNote: raw.focusNote || (focus && focus.note) || '',
      classColors: classColors,
      renders: {
        heatmap: renders.heatmap ? resolveUrl(renders.heatmap, base) : '',
        patches: renders.patches ? resolveUrl(renders.patches, base) : '',
        detections: renders.detections ? resolveUrl(renders.detections, base) : ''
      },
      urls: {
        original: resolveUrl(srcOf(raw.original), base),
        heatmap: resolveUrl(srcOf(raw.heatmap), base),
        retainedMask: resolveUrl(srcOf(raw.retainedMask), base),
        patchesOverlay: resolveUrl(srcOf(raw.patchesOverlay), base),
        detectionsOverlay: resolveUrl(srcOf(raw.detectionsOverlay), base)
      }
    };
  }

  /* ---------------------------------------------------------------- mount */

  function mount(target, options) {
    options = options || {};
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) throw new Error('MethodExplorer.mount: target not found');
    if (host.__meInstance) host.__meInstance.destroy();

    var registry = global.ESOD_SCENES || {};
    var initRaw = resolveScene(options, registry);
    host.innerHTML = '';
    var root = document.createElement('div');
    root.className = 'me';
    host.appendChild(root);

    if (!initRaw) {
      root.innerHTML = '<div class="me-error">Method Explorer: no scene was found. ' +
        'Load a scene script (for example <code>scenes/real-scenes.js</code> or <code>scenes/placeholder-scene.js</code>) ' +
        'or pass a scene object to <code>MethodExplorer.mount()</code>.</div>';
      return null;
    }

    // scene gallery (optional) — switcher is only shown when there are 2+ scenes
    var gallery = [];
    function addGalleryItem(item, fallbackKey) {
      var raw = null;
      if (typeof item === 'string') raw = registry[item] || null;
      else if (item && typeof item === 'object') raw = item;
      if (!raw) return;
      var key = sceneKey(raw, fallbackKey || ('scene_' + (gallery.length + 1)));
      for (var i = 0; i < gallery.length; i += 1) if (gallery[i].key === key) return;
      gallery.push({ key: key, raw: raw });
    }
    if (Array.isArray(options.scenes)) options.scenes.forEach(function (it, i) { addGalleryItem(it, 'scene_' + (i + 1)); });
    var initKey = sceneKey(initRaw, typeof options.scene === 'string' ? options.scene : 'scene_01');
    var hasInit = gallery.some(function (g) { return g.key === initKey; });
    if (!hasInit) {
      if (!gallery.length) addGalleryItem(initRaw, initKey);
      else gallery.unshift({ key: initKey, raw: initRaw });
    }

    var uid = 'me' + (++instanceCounter);
    root.setAttribute('role', 'region');
    root.setAttribute('aria-labelledby', uid + '-title');
    var interval = Math.max(400, Number(options.autoplayInterval) || 3600);
    var defaultZoom = [2, 3, 4].indexOf(Number(options.zoomLevel)) >= 0 ? Number(options.zoomLevel) : 2;

    /* ---------------- static shell ---------------- */
    root.innerHTML = [
      '<div class="me-header">',
      '  <div>',
      '    <p class="me-kicker">Interactive method explorer</p>',
      '    <h2 class="me-title" id="' + uid + '-title">How ESOD decides where to look</h2>',
      '    <p class="me-subtitle">Follow one image through four stages: original image \u2192 predicted heatmap \u2192 selected patches \u2192 detection results.</p>',
      '  </div>',
      '  <div class="me-badges">',
      '    <span class="me-badge me-badge--illustrative" data-me="badge">Illustrative Example</span>',
      '    <span class="me-badge me-badge--count" data-me="count">Step 1 / 4</span>',
      '  </div>',
      '</div>',
      '<div class="me-scenes" data-me="scenesWrap" aria-label="Example scenes" hidden>',
      '  <span class="me-scenes-label">Scenes</span>',
      '  <div class="me-scenes-list" data-me="scenes" role="group" aria-label="Choose a scene"></div>',
      '</div>',
      '<ol class="me-rail" aria-label="Method stages">' + STEPS.map(function (s, i) {
        return '<li><button type="button" class="me-rail-btn" data-me-step="' + i + '">' +
          '<span class="me-rail-num" aria-hidden="true">' + (i + 1) + '</span>' +
          '<span class="me-rail-text">' + s.rail + '</span></button></li>';
      }).join('') + '</ol>',
      '<div class="me-body">',
      '  <div class="me-stagewrap">',
      '    <div class="me-stage" data-me="stage" role="img" aria-label="Method stage visual"></div>',
      '    <p class="me-stagecaption" data-me="caption"></p>',
      '  </div>',
      '  <aside class="me-panel">',
      '    <p class="me-stepcount" data-me="stepcount"></p>',
      '    <h3 class="me-steptitle" data-me="steptitle"></h3>',
      '    <p class="me-sentence" data-me="sentence" aria-live="polite"></p>',
      '    <p class="me-detail" data-me="detail"></p>',
      '    <dl class="me-stats me-stats--three" data-me="stats"></dl>',
      '  </aside>',
      '</div>',
      '<div class="me-zoom" data-me="zoom" aria-label="Local zoom">',
      '  <div class="me-zoom-left">',
      '    <div class="me-zoomhead"><h4>Local zoom</h4><span class="me-zoomlabel" data-me="zoomlabel"></span></div>',
      '    <div class="me-lens">',
      '      <div class="me-lens-view" data-me="lensview"><img data-me="zoomimg" alt="" draggable="false"></div>',
      '      <div class="me-lens-empty" data-me="zoomempty">No region to zoom on in this scene.</div>',
      '    </div>',
      '  </div>',
      '  <div class="me-zoom-right">',
      '    <p class="me-focusnote" data-me="focusnote" hidden></p>',
      '    <div class="me-chips" data-me="chips" role="group" aria-label="Inspect a selected region"></div>',
      '    <div class="me-zoombar">',
      '      <span>Zoom</span>',
      '      <div class="me-seg" role="group" aria-label="Zoom magnification">',
      '        <button type="button" data-me-level="2" aria-pressed="false">2\u00d7</button>',
      '        <button type="button" data-me-level="3" aria-pressed="false">3\u00d7</button>',
      '        <button type="button" data-me-level="4" aria-pressed="false">4\u00d7</button>',
      '      </div>',
      '      <button type="button" class="me-linkbtn" data-me="zoomreset">Reset zoom</button>',
      '    </div>',
      '    <p class="me-zoomhelp">Tap the focus target, a region on the image, or a detection box to move the lens. Drag inside the lens to pan when zoomed in.</p>',
      '  </div>',
      '</div>',
      '<div class="me-controls">',
      '  <button type="button" class="me-btn" data-me="prev"><span class="me-btn-icon" aria-hidden="true">\u2190</span>Previous</button>',
      '  <button type="button" class="me-btn me-btn--primary" data-me="next">Next<span class="me-btn-icon" aria-hidden="true">\u2192</span></button>',
      '  <button type="button" class="me-btn me-btn--play" data-me="play" aria-pressed="false"><span class="me-btn-icon" aria-hidden="true">\u25b6</span><span data-me="playtext">Auto play</span></button>',
      '  <button type="button" class="me-btn me-btn--reset" data-me="reset"><span class="me-btn-icon" aria-hidden="true">\u21ba</span>Reset</button>',
      '</div>',
      '<div class="me-footnotes">',
      '  <p class="me-note" data-me="note"></p>',
      '  <p class="me-note me-credit" data-me="credit" hidden></p>',
      '</div>'
    ].join('\n');

    function q(name) {
      var node = root.querySelector('[data-me="' + name + '"]');
      if (!node) throw new Error('MethodExplorer: missing node ' + name);
      return node;
    }

    var stage = q('stage');
    var badgeEl = q('badge');
    var countEl = q('count');
    var scenesWrap = q('scenesWrap');
    var scenesList = q('scenes');
    var captionEl = q('caption');
    var stepcountEl = q('stepcount');
    var steptitleEl = q('steptitle');
    var sentenceEl = q('sentence');
    var detailEl = q('detail');
    var statsEl = q('stats');
    var zoomSection = q('zoom');
    var chipsEl = q('chips');
    var focusNoteEl = q('focusnote');
    var lensView = q('lensview');
    var zoomImg = q('zoomimg');
    var zoomEmpty = q('zoomempty');
    var zoomLabelEl = q('zoomlabel');
    var prevBtn = q('prev');
    var nextBtn = q('next');
    var playBtn = q('play');
    var playText = q('playtext');
    var resetBtn = q('reset');
    var noteEl = q('note');
    var creditEl = q('credit');
    var railButtons = Array.prototype.slice.call(root.querySelectorAll('[data-me-step]'));
    var levelButtons = Array.prototype.slice.call(root.querySelectorAll('[data-me-level]'));

    var state = {
      step: 0,
      playing: false,
      timer: null,
      zoom: { region: null, level: defaultZoom, vx: 0, vy: 0 },
      drag: null
    };

    var currentKey = initKey;
    var cur = null;
    var W = 0, H = 0, layers = [], focusLayerEl = null, classColorMap = {};

    /* ---------------- scene switcher ---------------- */
    function renderSceneSwitcher() {
      scenesList.innerHTML = '';
      if (gallery.length < 2) {
        scenesWrap.hidden = true;
        return;
      }
      scenesWrap.hidden = false;
      gallery.forEach(function (g) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'me-scene-btn';
        btn.setAttribute('data-me-scene', g.key);
        const thumb = new Image();
        thumb.loading = 'lazy'; thumb.alt = '';
        thumb.src = options.assetRoot + g.raw.base + g.raw.original.src;
        const title = document.createElement('span');
        title.textContent = g.raw.short_title.replace(/\b\w/g, c => c.toUpperCase()).replace(' The ', ' the ');
        btn.append(thumb,title);
        btn.setAttribute('aria-pressed', g.key === currentKey ? 'true' : 'false');
        btn.addEventListener('click', function () { switchScene(g.key); });
        scenesList.appendChild(btn);
      });
    }

    function updateSceneButtons() {
      Array.prototype.forEach.call(scenesList.querySelectorAll('.me-scene-btn'), function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-me-scene') === currentKey ? 'true' : 'false');
      });
    }

    /* ---------------- scene-dependent builders ---------------- */
    function makeImg(className, src, alt) {
      var img = document.createElement('img');
      img.className = className;
      img.alt = alt || '';
      img.draggable = false;
      img.decoding = 'async';
      img.src = src;
      return img;
    }

    function buildOverlaySvg() {
      return svgEl('svg', {
        'class': 'me-overlay',
        viewBox: '0 0 ' + W + ' ' + H,
        preserveAspectRatio: 'none',
        'aria-hidden': 'true',
        focusable: 'false'
      });
    }

    // placeholder / fallback: dim everything outside kept patches and draw labelled teal boxes
    function buildPatchFallbackOverlay() {
      var svg = buildOverlaySvg();
      var d = 'M0 0 H' + W + ' V' + H + ' H0 Z';
      cur.patches.forEach(function (p) {
        d += ' M' + p.x + ' ' + p.y + ' H' + (p.x + p.w) + ' V' + (p.y + p.h) + ' H' + p.x + ' Z';
      });
      svg.appendChild(svgEl('path', { d: d, fill: 'rgba(15, 23, 42, 0.5)', 'fill-rule': 'evenodd' }));
      cur.patches.forEach(function (p, i) {
        var g = svgEl('g', { 'class': 'me-patch', 'data-patch': p.id });
        g.appendChild(svgEl('rect', {
          'class': 'me-patch-box',
          x: p.x, y: p.y, width: p.w, height: p.h, rx: 2,
          fill: 'rgba(45, 212, 191, 0.10)', stroke: '#2dd4bf', 'stroke-width': 3
        }));
        var text = String(p.shortLabel || p.label || ('Patch ' + (i + 1)));
        var pillH = 30;
        var pillW = 18 + text.length * 10.4;
        g.appendChild(svgEl('rect', {
          x: p.x + 8, y: p.y + 8, width: pillW, height: pillH, rx: 7,
          fill: 'rgba(15, 23, 42, 0.78)'
        }));
        var label = svgEl('text', {
          x: p.x + 17, y: p.y + 8 + 20.5,
          fill: '#ffffff', 'font-size': 18, 'font-weight': 600,
          'font-family': "'Segoe UI', Arial, sans-serif"
        });
        label.textContent = text;
        g.appendChild(label);
        svg.appendChild(g);
      });
      return svg;
    }

    // real scenes: A's patches_overlay_rgba.png provides the teal rectangles on top of the
    // retained-mask composite; transparent hit rectangles below make every patch clickable.
    function buildPatchHitOverlay() {
      var svg = buildOverlaySvg();
      cur.patches.forEach(function (p) {
        var g = svgEl('g', { 'class': 'me-patch', 'data-patch': p.id });
        g.appendChild(svgEl('rect', {
          'class': 'me-patch-hit',
          x: p.x, y: p.y, width: p.w, height: p.h, rx: 1.5,
          fill: 'rgba(45, 212, 191, 0.001)', stroke: 'transparent', 'stroke-width': 3
        }));
        svg.appendChild(g);
      });
      return svg;
    }

    function buildDetectionOverlay() {
      var svg = buildOverlaySvg();
      cur.detections.forEach(function (det) {
        var color = classColorMap[det.label] || CLASS_COLORS[0];
        var g = svgEl('g', { 'class': 'me-det', 'data-det': det.id });
        // dark under-stroke keeps boxes visible on bright roads and on white bus boxes
        g.appendChild(svgEl('rect', {
          x: det.x - 0.5, y: det.y - 0.5, width: det.w + 1, height: det.h + 1, rx: 1.5,
          fill: 'none', stroke: 'rgba(15, 23, 42, 0.55)', 'stroke-width': 4.4
        }));
        g.appendChild(svgEl('rect', {
          'class': 'me-det-box',
          x: det.x, y: det.y, width: det.w, height: det.h, rx: 1.5,
          fill: hexToRgba(color, 0.12), stroke: color, 'stroke-width': 2.6
        }));
        var textStr = det.label + (det.score !== null ? ' ' + det.score.toFixed(2) : '');
        var label = svgEl('text', {
          'class': 'me-det-label',
          y: (det.y - 6 < 20) ? (det.y + det.h + 20) : (det.y - 6),
          'font-size': 20,
          fill: '#ffffff'
        });
        var est = textStr.length * 11.5;
        if (det.x + est > W - 4) {
          label.setAttribute('x', det.x + det.w);
          label.setAttribute('text-anchor', 'end');
        } else {
          label.setAttribute('x', det.x);
        }
        label.textContent = textStr;
        g.appendChild(label);
        svg.appendChild(g);
      });
      return svg;
    }

    function buildLegendOverlay() {
      var wrap = document.createElement('div');
      wrap.className = 'me-detlegend';
      var counts = {};
      cur.detections.forEach(function (d) { counts[d.label] = (counts[d.label] || 0) + 1; });
      var labels = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || (a < b ? -1 : 1); });
      var shown = labels.slice(0, 6);
      shown.forEach(function (label) {
        var span = document.createElement('span');
        var swatch = document.createElement('i');
        swatch.style.background = classColorMap[label] || CLASS_COLORS[0];
        swatch.style.color = classColorMap[label] || CLASS_COLORS[0];
        span.appendChild(swatch);
        span.appendChild(document.createTextNode(label + ' \u00d7' + counts[label]));
        wrap.appendChild(span);
      });
      if (labels.length > shown.length) {
        var more = document.createElement('span');
        more.className = 'me-detlegend-more';
        more.textContent = '+' + (labels.length - shown.length) + ' more classes';
        wrap.appendChild(more);
      }
      return wrap;
    }

    function buildFocusLayer() {
      var wrap = document.createElement('div');
      wrap.className = 'me-focuslayer';
      wrap.setAttribute('aria-hidden', 'true');
      if (!cur.focus) return wrap;
      var f = cur.focus;
      var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      svg.appendChild(svgEl('rect', { x: f.x, y: f.y, width: f.w, height: f.h, fill: 'none', stroke: 'rgba(15, 23, 42, 0.72)', 'stroke-width': 6 }));
      svg.appendChild(svgEl('rect', { x: f.x, y: f.y, width: f.w, height: f.h, fill: 'none', stroke: '#fde047', 'stroke-width': 2.6, 'stroke-dasharray': '9 6' }));
      var pillW = 78, pillH = 26;
      var px = clamp(f.x + 8, 2, W - pillW - 2);
      var py = clamp(f.y + 8, 2, H - pillH - 2);
      svg.appendChild(svgEl('rect', { x: px, y: py, width: pillW, height: pillH, rx: 6, fill: 'rgba(15, 23, 42, 0.82)' }));
      var label = svgEl('text', {
        x: px + 39, y: py + 18, 'text-anchor': 'middle',
        fill: '#ffffff', 'font-size': 14, 'font-weight': 700, 'letter-spacing': 1.3,
        'font-family': "'Segoe UI', Arial, sans-serif"
      });
      label.textContent = 'FOCUS';
      svg.appendChild(label);
      wrap.appendChild(svg);
      return wrap;
    }

    function buildLayers() {
      stage.innerHTML = '';
      layers = [];
      var sc = cur;

      // 1. original image
      var l0 = document.createElement('div');
      l0.className = 'me-layer';
      l0.appendChild(makeImg('me-base', sc.urls.original, sc.original.alt || 'Original image'));
      layers.push(l0);

      // 2. predicted heatmap
      var l1 = document.createElement('div');
      l1.className = 'me-layer';
      if (sc.renders.heatmap) {
        l1.appendChild(makeImg('me-render', sc.renders.heatmap, 'Predicted objectness heatmap'));
      } else {
        l1.appendChild(makeImg('me-base', sc.urls.original, ''));
        if (sc.urls.heatmap) {
          var heat = makeImg('me-heat', sc.urls.heatmap, sc.heatmap.alt || '');
          heat.style.opacity = String(isFinite(Number(sc.heatmap.opacity)) ? Number(sc.heatmap.opacity) : 1);
          l1.appendChild(heat);
          var lg = document.createElement('div');
          lg.className = 'me-heatlegend';
          lg.setAttribute('aria-hidden', 'true');
          lg.innerHTML = '<span>Low</span><span class="me-heatbar"></span><span>High objectness</span>';
          l1.appendChild(lg);
        }
      }
      layers.push(l1);

      // 3. selected patches / retained regions
      var l2 = document.createElement('div');
      l2.className = 'me-layer me-layer--patches';
      if (sc.renders.patches) {
        l2.appendChild(makeImg('me-render', sc.renders.patches, 'Candidate object regions'));
      } else if (sc.urls.retainedMask) {
        // A's retained_mask.png (white = keep original, black = dim). An inline SVG
        // luminance mask composites the kept pixels over a dimmed copy of the same frame.
        l2.appendChild(makeImg('me-base me-base--dim', sc.urls.original, ''));
        var maskId = 'me-mask-' + uid;
        var msvg = buildOverlaySvg();
        msvg.classList.add('me-masklayer');
        var defs = svgEl('defs');
        var mask = svgEl('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H });
        mask.appendChild(svgEl('image', {
          href: sc.urls.retainedMask, x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'none'
        }));
        defs.appendChild(mask);
        msvg.appendChild(defs);
        msvg.appendChild(svgEl('image', {
          href: sc.urls.original, x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'none',
          mask: 'url(#' + maskId + ')'
        }));
        l2.appendChild(msvg);
        if (sc.urls.patchesOverlay) l2.appendChild(makeImg('me-overlay-img', sc.urls.patchesOverlay, ''));
        if (sc.patches.length) l2.appendChild(buildPatchHitOverlay());
      } else {
        l2.appendChild(makeImg('me-base', sc.urls.original, ''));
        if (sc.patches.length) l2.appendChild(buildPatchFallbackOverlay());
      }
      layers.push(l2);

      // 4. detections
      var l3 = document.createElement('div');
      l3.className = 'me-layer';
      if (sc.renders.detections) {
        l3.appendChild(makeImg('me-render', sc.renders.detections, 'Final detection results'));
      } else {
        l3.appendChild(makeImg('me-base', sc.urls.original, ''));
        if (sc.detections.length) {
          l3.appendChild(buildDetectionOverlay());
          l3.appendChild(buildLegendOverlay());
        }
      }
      layers.push(l3);

      layers.forEach(function (layer, i) {
        layer.setAttribute('data-layer', String(i));
        layer.setAttribute('aria-hidden', 'true');
        stage.appendChild(layer);
      });

      focusLayerEl = buildFocusLayer();
      stage.appendChild(focusLayerEl);
      stage.style.aspectRatio = W + ' / ' + H;
    }

    /* ---------------- text / meta ---------------- */
    function renderBadge() {
      if (cur.illustrative) {
        badgeEl.className = 'me-badge me-badge--illustrative';
        badgeEl.textContent = cur.badge || 'Illustrative Example';
        badgeEl.hidden = false;
      } else if (cur.badge) {
        badgeEl.className = 'me-badge me-badge--real';
        badgeEl.textContent = cur.badge;
        badgeEl.hidden = false;
      } else {
        badgeEl.hidden = true;
        badgeEl.textContent = '';
      }
    }

    function renderStats() {
      var cells = [];
      if (cur.statistics) {
        var st = cur.statistics;
        var thr = fmtNum(cur.threshold !== null ? cur.threshold : 0.25);
        cells = [
          { label: 'Resolution', value: W + ' \u00d7 ' + H },
          { label: 'Selected Area', value: (st.area_ratio * 100).toFixed(1) + '%' },
          { label: 'Covered Centers', value: st.covered + '/' + st.objects },
          {label:'Matched Objects',value:st.tp+'/'+st.objects},
          {label:'Predicted Boxes',value:String(cur.detections.length)},
          {label:'Patches',value:String(st.patch_count)}
        ];
        statsEl.className = 'me-stats me-stats--measure';
      } else {
        cells = [
          { label: 'Resolution', value: W + ' \u00d7 ' + H },
          { label: 'Patches', value: cur.patches.length ? String(cur.patches.length) : '\u2014' },
          { label: 'Detections', value: cur.detections.length ? String(cur.detections.length) : '\u2014' }
        ];
        statsEl.className = 'me-stats me-stats--three';
      }
      statsEl.innerHTML = '';
      cells.forEach(function (c) {
        var div = document.createElement('div');
        var dt = document.createElement('dt');
        dt.textContent = c.label;
        var dd = document.createElement('dd');
        dd.textContent = c.value;
        div.appendChild(dt);
        div.appendChild(dd);
        statsEl.appendChild(div);
      });
    }

    function renderFootnotes() {
      if (cur.illustrative) {
        noteEl.textContent = 'Illustrative Example \u2014 this scene, its heatmap, patch boxes and detections are synthetic placeholders, not a real model result. The placeholder scene is kept for history and testing; the default page now shows member A\u2019s reproduction outputs.';
        noteEl.hidden = false;
        creditEl.hidden = true;
        creditEl.textContent = '';
        return;
      }
      noteEl.textContent = cur.note || cur.caption || '';
      noteEl.hidden = !noteEl.textContent;
      creditEl.textContent = cur.credit || '';
      creditEl.hidden = !creditEl.textContent;
    }

    function renderFocusNote() {
      if (cur.focusNote) {
        focusNoteEl.textContent = (cur.raw.scene_id === "scene_01" ? "Tree cover obscures most of this car. " : "") + cur.focusNote.replace('Missed case A','Case B').replace('Low-score case C','Case C').replace(' (inside = false)','');
        focusNoteEl.hidden = false;
      } else {
        focusNoteEl.textContent = '';
        focusNoteEl.hidden = true;
      }
    }

    /* ---------------- zoom ---------------- */
    function clampPan() {
      var r = state.zoom.region;
      if (!r) return;
      var z = state.zoom.level;
      var vw = r.w / z, vh = r.h / z;
      state.zoom.vx = clamp(state.zoom.vx, r.x, r.x + r.w - vw);
      state.zoom.vy = clamp(state.zoom.vy, r.y, r.y + r.h - vh);
    }

    function renderLens() {
      var r = state.zoom.region;
      if (!r) return;
      lensView.style.aspectRatio = r.w + ' / ' + r.h;
      var vw = lensView.clientWidth;
      if (!vw) return;
      var z = state.zoom.level;
      var scale = z * vw / r.w; // CSS px per source px
      zoomImg.style.width = (W * scale) + 'px';
      zoomImg.style.height = (H * scale) + 'px';
      zoomImg.style.left = (-state.zoom.vx * scale) + 'px';
      zoomImg.style.top = (-state.zoom.vy * scale) + 'px';
    }
    zoomImg.addEventListener('load', function () { if (state.zoom.region) renderLens(); });

    function setActiveDetection(detId) {
      Array.prototype.forEach.call(stage.querySelectorAll('.me-det'), function (n) {
        n.classList.toggle('is-active', detId !== null && n.getAttribute('data-det') === detId);
      });
    }

    function setActivePatch(patchId) {
      Array.prototype.forEach.call(stage.querySelectorAll('.me-patch'), function (n) {
        n.classList.toggle('is-active', patchId !== null && n.getAttribute('data-patch') === patchId);
      });
    }

    function updateZoomUi() {
      var r = state.zoom.region;
      zoomLabelEl.textContent = r ? r.label : 'No region selected';
      Array.prototype.forEach.call(chipsEl.querySelectorAll('.me-chip'), function (chip) {
        var key = chip.getAttribute('data-me-chip');
        var pressed = !!r && ((key === 'focus' && r.source === 'focus') ||
          (r.source === 'patch' && key === r.id));
        chip.setAttribute('aria-pressed', pressed ? 'true' : 'false');
      });
      levelButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', Number(b.getAttribute('data-me-level')) === state.zoom.level ? 'true' : 'false');
      });
      setActiveDetection(r && r.source === 'detection' ? r.detId : null);
      setActivePatch(r && r.source === 'patch' ? r.id : null);
    }

    function setZoomRegion(region, opts) {
      opts = opts || {};
      if (!region) {
        state.zoom.region = null;
        updateZoomUi();
        return;
      }
      var x = clamp(Number(region.x), 0, W);
      var y = clamp(Number(region.y), 0, H);
      var w = clamp(Number(region.w), 1, W - x);
      var h = clamp(Number(region.h), 1, H - y);
      if (![x, y, w, h].every(isFinite)) return;
      state.zoom.region = {
        x: x, y: y, w: w, h: h,
        label: region.label || 'Region',
        id: region.id || null,
        detId: region.detId || null,
        source: region.source || 'custom'
      };
      if (!opts.keepPan) {
        var cx = isFinite(Number(region.cx)) ? Number(region.cx) : x + w / 2;
        var cy = isFinite(Number(region.cy)) ? Number(region.cy) : y + h / 2;
        var z0 = state.zoom.level;
        state.zoom.vx = cx - (w / z0) / 2;
        state.zoom.vy = cy - (h / z0) / 2;
      }
      clampPan();
      zoomEmpty.hidden = true;
      renderLens();
      updateZoomUi();
    }

    function focusFocus() {
      if (!cur || !cur.focus) return false;
      var f = cur.focus;
      setZoomRegion({
        x: f.x, y: f.y, w: f.w, h: f.h,
        label: f.label, id: 'focus', source: 'focus',
        cx: f.cx, cy: f.cy
      });
      return true;
    }

    function focusPatch(p) {
      if (!p || !cur) return;
      var cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      setZoomRegion({
        x: p.x, y: p.y, w: p.w, h: p.h,
        label: p.label, id: p.id, source: 'patch',
        cx: cx, cy: cy
      });
    }

    function focusDetection(d) {
      if (!d || !cur) return;
      var rw = Math.min(W, Math.max(d.w + 150, 300));
      var rh = Math.min(H, Math.max(d.h + 130, 210));
      var rx = clamp(d.x + d.w / 2 - rw / 2, 0, W - rw);
      var ry = clamp(d.y + d.h / 2 - rh / 2, 0, H - rh);
      setZoomRegion({
        x: rx, y: ry, w: rw, h: rh,
        label: d.label + (d.score !== null ? ' \u00b7 ' + d.score.toFixed(2) : ''),
        id: d.id, detId: d.id, source: 'detection',
        cx: d.x + d.w / 2, cy: d.y + d.h / 2
      });
    }

    function setZoomLevel(level) {
      level = Number(level);
      if ([2, 3, 4].indexOf(level) < 0 || level === state.zoom.level) return;
      var r = state.zoom.region;
      if (r) {
        var oldVw = r.w / state.zoom.level, oldVh = r.h / state.zoom.level;
        var cx = state.zoom.vx + oldVw / 2;
        var cy = state.zoom.vy + oldVh / 2;
        state.zoom.level = level;
        state.zoom.vx = cx - (r.w / level) / 2;
        state.zoom.vy = cy - (r.h / level) / 2;
        clampPan();
        renderLens();
      } else {
        state.zoom.level = level;
      }
      updateZoomUi();
    }

    function resetDefaultLens() {
      if (!cur) return;
      if (cur.focus) {
        focusFocus();
      } else if (cur.patches.length) {
        focusPatch(cur.patches[0]);
      } else {
        state.zoom.region = null;
        updateZoomUi();
      }
    }

    function resetZoomRegion() {
      state.zoom.level = defaultZoom;
      resetDefaultLens();
    }

    function patchAt(sx, sy) {
      var best = null;
      for (var i = 0; i < cur.patches.length; i += 1) {
        var p = cur.patches[i];
        if (sx >= p.x && sx <= p.x + p.w && sy >= p.y && sy <= p.y + p.h) {
          if (!best || p.w * p.h < best.w * best.h) best = p;
        }
      }
      return best;
    }

    function detectionAt(sx, sy) {
      var best = null;
      for (var i = 0; i < cur.detections.length; i += 1) {
        var d = cur.detections[i];
        if (sx >= d.x - 4 && sx <= d.x + d.w + 4 && sy >= d.y - 4 && sy <= d.y + d.h + 4) {
          if (!best || d.w * d.h < best.w * best.h) best = d;
        }
      }
      return best;
    }

    function representativePatches(sc) {
      if (!sc.focus) {
        if (sc.patches.length <= 4) return sc.patches.slice();
        return sc.patches.slice()
          .sort(function (a, b) { return b.w * b.h - a.w * a.h || a.index - b.index; })
          .slice(0, 4)
          .sort(function (a, b) { return a.index - b.index; });
      }
      var scored = sc.patches.map(function (p) {
        var count = 0;
        sc.detections.forEach(function (d) {
          var cx = d.x + d.w / 2, cy = d.y + d.h / 2;
          if (cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h) count += 1;
        });
        return { p: p, count: count };
      });
      scored.sort(function (a, b) {
        return b.count - a.count || (b.p.w * b.p.h) - (a.p.w * a.p.h) || a.p.index - b.p.index;
      });
      return scored.slice(0, 3).map(function (s) { return s.p; }).sort(function (a, b) { return a.index - b.index; });
    }

    function buildChips() {
      chipsEl.innerHTML = '';
      var items = [];
      if (cur.focus) items.push({ type: 'focus', label: 'Focus target' });
      representativePatches(cur).forEach(function (p) {
        items.push({ type: 'patch', label: p.label, patch: p });
      });
      items.forEach(function (it) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'me-chip';
        btn.setAttribute('aria-pressed', 'false');
        if (it.type === 'focus') {
          btn.setAttribute('data-me-chip', 'focus');
          btn.textContent = 'Focus target';
          btn.title = cur.focus.label;
          btn.addEventListener('click', function () { focusFocus(); });
        } else {
          btn.setAttribute('data-me-chip', it.patch.id);
          btn.textContent = it.label;
          btn.addEventListener('click', function () { focusPatch(it.patch); });
        }
        chipsEl.appendChild(btn);
      });
      var canZoom = !!(cur.focus || cur.patches.length);
      zoomSection.hidden = !canZoom;
    }

    /* ---------------- steps ---------------- */
    function captionsFor(sc) {
      return ['Input image · '+sc.W+' × '+sc.H, 'Brightness indicates objectness.', 'Select a patch to zoom in.', 'Boxes show scores ≥ '+fmtNum(sc.threshold)+'.'];
    }

    function stageAria(step) {
      if (step === 0) return 'Stage 1 of 4: the original high-resolution image for ' + cur.title;
      if (step === 1) return 'Stage 2 of 4: ' + cur.title + ' with the predicted objectness heatmap overlaid';
      if (step === 2) return 'Stage 3 of 4: ' + cur.title + ' with ' + cur.patches.length + ' retained feature-patch regions highlighted; dimmed areas are discarded background';
      return 'Stage 4 of 4: ' + cur.title + ' with ' + cur.detections.length + ' detection boxes at the ' +
        fmtNum(cur.threshold !== null ? cur.threshold : 0.25) + ' display threshold';
    }

    function setStep(index, opts) {
      opts = opts || {};
      if (!cur) return;
      index = clamp(Number(index) || 0, 0, STEPS.length - 1);
      state.step = index;

      railButtons.forEach(function (b, i) {
        if (i === index) b.setAttribute('aria-current', 'step');
        else b.removeAttribute('aria-current');
        b.classList.toggle('is-done', i < index);
      });

      layers.forEach(function (layer, i) {
        var active = i === index;
        layer.classList.toggle('is-active', active);
        if (active) layer.removeAttribute('aria-hidden');
        else layer.setAttribute('aria-hidden', 'true');
      });
      if (focusLayerEl) focusLayerEl.classList.toggle('is-visible', index >= 1 && !!cur.focus);

      var def = STEPS[index];
      stepcountEl.textContent = 'Step ' + (index + 1) + ' of ' + STEPS.length;
      steptitleEl.textContent = def.title;
      sentenceEl.textContent = def.sentence;
      detailEl.textContent = def.detail;
      captionEl.textContent = captionsFor(cur)[index];
      countEl.textContent = 'Step ' + (index + 1) + ' / ' + STEPS.length;
      prevBtn.disabled = index === 0;
      nextBtn.disabled = index === STEPS.length - 1;
      stage.setAttribute('aria-label', stageAria(index));
      stage.classList.toggle('is-clickable',
        (index === 2 && cur.patches.length > 0) || (index === 3 && cur.detections.length > 0));

      // leave a detection-framed lens behind when moving away from the results step
      if (state.zoom.region && state.zoom.region.source === 'detection' && index !== 3) {
        resetDefaultLens();
      }
      if (opts.manual) pause();
    }

    function go(delta) {
      var n = state.step + delta;
      if (n < 0 || n >= STEPS.length) return;
      setStep(n, { manual: true });
    }

    function play() {
      if (state.playing) return;
      state.playing = true;
      root.classList.add('me--playing');
      playBtn.setAttribute('aria-pressed', 'true');
      playText.textContent = 'Pause';
      playBtn.querySelector('.me-btn-icon').textContent = '\u275a\u275a';
      state.timer = global.setInterval(function () {
        var n = state.step + 1;
        if (n >= STEPS.length) n = 0;
        setStep(n, { auto: true });
      }, interval);
    }

    function pause() {
      if (state.timer) {
        global.clearInterval(state.timer);
        state.timer = null;
      }
      state.playing = false;
      root.classList.remove('me--playing');
      playBtn.setAttribute('aria-pressed', 'false');
      playText.textContent = 'Auto play';
      playBtn.querySelector('.me-btn-icon').textContent = '\u25b6';
    }

    function reset() {
      pause();
      setStep(0, { auto: true });
      resetZoomRegion();
    }

    /* ---------------- load / switch scene ---------------- */
    function loadScene(raw, opts) {
      opts = opts || {};
      var normalized = normalizeScene(raw, options);
      cur = normalized;
      currentKey = sceneKey(raw, cur.name);
      W = cur.W; H = cur.H;
      state.zoom.level = [2, 3, 4].indexOf(state.zoom.level) >= 0 ? state.zoom.level : defaultZoom;

      // class colours: VisDrone palette + any per-scene overrides; unknown classes get fallbacks
      classColorMap = {};
      Object.keys(cur.classColors || {}).forEach(function (k) { classColorMap[k] = cur.classColors[k]; });
      var used = 0;
      cur.detections.forEach(function (d) {
        if (!classColorMap[d.label]) {
          classColorMap[d.label] = CLASS_COLORS[used % CLASS_COLORS.length];
          used += 1;
        }
      });

      root.setAttribute('data-scene', cur.name);
      root.classList.toggle('me--illustrative', !!cur.illustrative);
      updateSceneButtons();
      renderBadge();
      renderStats();
      renderFootnotes();
      renderFocusNote();
      stage.style.aspectRatio = W + ' / ' + H;
      buildLayers();
      buildChips();

      // lens image is always the original frame of the current scene
      state.zoom.region = null;
      state.zoom.vx = 0;
      state.zoom.vy = 0;
      zoomImg.src = cur.urls.original;
      zoomImg.alt = '';
      resetDefaultLens();

      var stepToShow = opts.keepStep ? state.step : 0;
      setStep(stepToShow, {});
      if (global.requestAnimationFrame) global.requestAnimationFrame(renderLens);
    }

    function switchScene(key) {
      if (!key || key === currentKey) return;
      var entry = null;
      for (var i = 0; i < gallery.length; i += 1) if (gallery[i].key === key) { entry = gallery[i]; break; }
      if (!entry) return;
      pause();
      loadScene(entry.raw, { keepStep: true });
    }

    /* ---------------- listeners ---------------- */
    lensView.addEventListener('pointerdown', function (ev) {
      if (!state.zoom.region) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      state.drag = {
        id: ev.pointerId,
        x: ev.clientX, y: ev.clientY,
        vx: state.zoom.vx, vy: state.zoom.vy
      };
      if (lensView.setPointerCapture) {
        try { lensView.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
      }
      lensView.classList.add('is-dragging');
      ev.preventDefault();
    });
    lensView.addEventListener('pointermove', function (ev) {
      if (!state.drag || state.drag.id !== ev.pointerId) return;
      var r = state.zoom.region;
      if (!r) return;
      var vw = lensView.clientWidth;
      if (!vw) return;
      var scale = state.zoom.level * vw / r.w;
      state.zoom.vx = state.drag.vx - (ev.clientX - state.drag.x) / scale;
      state.zoom.vy = state.drag.vy - (ev.clientY - state.drag.y) / scale;
      clampPan();
      renderLens();
    });
    function endDrag(ev) {
      if (state.drag && ev.pointerId === state.drag.id) {
        state.drag = null;
        lensView.classList.remove('is-dragging');
      }
    }
    lensView.addEventListener('pointerup', endDrag);
    lensView.addEventListener('pointercancel', endDrag);
    lensView.addEventListener('lostpointercapture', endDrag);

    stage.addEventListener('click', function (ev) {
      if (!cur) return;
      var rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var fx = (ev.clientX - rect.left) / rect.width;
      var fy = (ev.clientY - rect.top) / rect.height;
      if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
      var sx = fx * W, sy = fy * H;
      if (state.step === 3 && cur.detections.length) {
        var d = detectionAt(sx, sy);
        if (d) { focusDetection(d); stage.dispatchEvent(new Event('inspectRegion')); return; }
      }
      if (state.step === 2 && cur.patches.length) {
        var p = patchAt(sx, sy);
        if (p) { focusPatch(p); stage.dispatchEvent(new Event('inspectRegion')); }
      }
    });

    levelButtons.forEach(function (b) {
      b.addEventListener('click', function () { setZoomLevel(Number(b.getAttribute('data-me-level'))); });
    });
    root.querySelector('[data-me="zoomreset"]').addEventListener('click', function () { resetZoomRegion(); });

    prevBtn.addEventListener('click', function () { go(-1); });
    nextBtn.addEventListener('click', function () { go(1); });
    playBtn.addEventListener('click', function () { if (state.playing) pause(); else play(); });
    resetBtn.addEventListener('click', function () { reset(); });
    railButtons.forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (i !== state.step) setStep(i, { manual: true });
      });
    });

    function onKeyDown(ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      var key = ev.key;
      var t = ev.target;
      var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (key === 'ArrowRight') { ev.preventDefault(); go(1); }
      else if (key === 'ArrowLeft') { ev.preventDefault(); go(-1); }
      else if (key === 'Home') { ev.preventDefault(); setStep(0, { manual: true }); }
      else if (key === 'End') { ev.preventDefault(); setStep(STEPS.length - 1, { manual: true }); }
    }
    root.addEventListener('keydown', onKeyDown);

    var ro = null;
    if (global.ResizeObserver) {
      ro = new global.ResizeObserver(function () { renderLens(); });
      ro.observe(lensView);
    }
    function onWinResize() { renderLens(); }
    global.addEventListener('resize', onWinResize);

    /* ---------------- start ---------------- */
    renderSceneSwitcher();
    var startStep = clamp(Number(options.startStep) || 0, 0, STEPS.length - 1);
    state.step = startStep;
    loadScene(initRaw, { keepStep: true });
    if (options.autoplay) play();

    var api = {
      version: VERSION,
      root: root,
      get scene() { return cur ? cur.raw : null; },
      next: function () { go(1); },
      prev: function () { go(-1); },
      setStep: function (i) { setStep(i, { manual: true }); },
      play: play,
      pause: pause,
      reset: reset,
      setScene: function (keyOrScene) {
        if (typeof keyOrScene === 'string') { switchScene(keyOrScene); return; }
        if (keyOrScene && typeof keyOrScene === 'object') {
          var k = sceneKey(keyOrScene, 'scene');
          if (!gallery.some(function (g) { return g.key === k; })) {
            gallery.push({ key: k, raw: keyOrScene });
            renderSceneSwitcher();
          }
          if (k !== currentKey) {
            pause();
            loadScene(keyOrScene, { keepStep: true });
          }
        }
      },
      setZoomRegion: function (region) { setZoomRegion(region); },
      setZoomLevel: setZoomLevel,
      getState: function () {
        var r = state.zoom.region;
        return {
          scene: cur ? cur.name : null,
          step: state.step,
          stepId: STEPS[state.step].id,
          playing: state.playing,
          level: state.zoom.level,
          region: r ? { x: r.x, y: r.y, w: r.w, h: r.h, label: r.label, source: r.source, id: r.id } : null,
          scenery: cur && cur.statistics ? {
            area_ratio: cur.statistics.area_ratio,
            covered: cur.statistics.covered,
            objects: cur.statistics.objects,
            detections: cur.detections.length,
            patches: cur.patches.length,
            threshold: cur.threshold
          } : null
        };
      },
      destroy: function () {
        pause();
        if (state.timer) global.clearInterval(state.timer);
        if (ro) ro.disconnect();
        global.removeEventListener('resize', onWinResize);
        root.removeEventListener('keydown', onKeyDown);
        if (root.parentNode) root.parentNode.removeChild(root);
        if (host.__meInstance === api) host.__meInstance = null;
      }
    };

    host.__meInstance = api;
    return api;
  }

  global.MethodExplorer = {
    version: VERSION,
    mount: mount,
    classColors: VISDRONE_COLORS,
    steps: STEPS.map(function (s) { return { id: s.id, title: s.title, sentence: s.sentence, detail: s.detail }; })
  };
})(window);
