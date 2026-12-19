/*
 * Hexapod.info Pure-Canvas 3D STL Viewer (window.HexapodViewer3D)
 * Zero-dependency HTML5 Canvas 3D engine supporting Binary & ASCII STL files,
 * smooth pointer orbit/zoom, wireframe mode, auto-spin, offline schematic fallback,
 * and local .stl file upload/drag-and-drop.
 */
(function (root) {
  'use strict';

  var ACCENTS = {
    ar6s: { hex: '#ffb44c', rgb: [255, 180, 76], edge: 'rgba(255, 212, 148, 0.72)' },
    hex6p: { hex: '#52dbfa', rgb: [82, 219, 250], edge: 'rgba(164, 238, 255, 0.72)' }
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function formatMinutes(mins) {
    var m = Math.max(0, Math.round(Number(mins) || 0));
    var h = Math.floor(m / 60);
    var rem = m % 60;
    return h > 0 ? h + 'h ' + rem + 'm' : rem + 'm';
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined) return;
        if (k === 'className') node.className = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k === 'title') node.title = v;
        else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var arr = Array.isArray(children) ? children : [children];
      arr.forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return node;
  }

  function parseBinaryStl(buffer) {
    if (!buffer || buffer.byteLength < 84) return null;
    var view = new DataView(buffer);
    var triCount = view.getUint32(80, true);
    if (triCount === 0 || 84 + 50 * triCount !== buffer.byteLength) {
      return null;
    }
    var raw = new Float32Array(triCount * 9);
    var offset = 84;
    for (var i = 0; i < triCount; i += 1) {
      var base = i * 9;
      raw[base] = view.getFloat32(offset + 12, true);
      raw[base + 1] = view.getFloat32(offset + 16, true);
      raw[base + 2] = view.getFloat32(offset + 20, true);
      raw[base + 3] = view.getFloat32(offset + 24, true);
      raw[base + 4] = view.getFloat32(offset + 28, true);
      raw[base + 5] = view.getFloat32(offset + 32, true);
      raw[base + 6] = view.getFloat32(offset + 36, true);
      raw[base + 7] = view.getFloat32(offset + 40, true);
      raw[base + 8] = view.getFloat32(offset + 44, true);
      offset += 50;
    }
    return raw;
  }

  function parseAsciiStl(buffer) {
    var text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
    if (text.indexOf('vertex') === -1) return null;
    var coords = [];
    var re = /vertex\s+([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s+([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s+([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      coords.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    }
    var triCount = Math.floor(coords.length / 9);
    if (triCount === 0) return null;
    var raw = new Float32Array(triCount * 9);
    for (var i = 0; i < raw.length; i += 1) {
      raw[i] = coords[i];
    }
    return raw;
  }

  function buildMeshFromRawVerts(rawVerts, isSchematic) {
    var nTris = Math.floor(rawVerts.length / 9);
    var minX = Infinity;
    var minY = Infinity;
    var minZ = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    var maxZ = -Infinity;
    var signedVol6 = 0;

    for (var i = 0; i < nTris; i += 1) {
      var b = i * 9;
      var x0 = rawVerts[b], y0 = rawVerts[b + 1], z0 = rawVerts[b + 2];
      var x1 = rawVerts[b + 3], y1 = rawVerts[b + 4], z1 = rawVerts[b + 5];
      var x2 = rawVerts[b + 6], y2 = rawVerts[b + 7], z2 = rawVerts[b + 8];

      if (x0 < minX) minX = x0; if (x0 > maxX) maxX = x0;
      if (y0 < minY) minY = y0; if (y0 > maxY) maxY = y0;
      if (z0 < minZ) minZ = z0; if (z0 > maxZ) maxZ = z0;

      if (x1 < minX) minX = x1; if (x1 > maxX) maxX = x1;
      if (y1 < minY) minY = y1; if (y1 > maxY) maxY = y1;
      if (z1 < minZ) minZ = z1; if (z1 > maxZ) maxZ = z1;

      if (x2 < minX) minX = x2; if (x2 > maxX) maxX = x2;
      if (y2 < minY) minY = y2; if (y2 > maxY) maxY = y2;
      if (z2 < minZ) minZ = z2; if (z2 > maxZ) maxZ = z2;

      signedVol6 +=
        x0 * (y1 * z2 - y2 * z1) -
        y0 * (x1 * z2 - x2 * z1) +
        z0 * (x1 * y2 - x2 * y1);
    }

    var flipWinding = signedVol6 < 0;
    var dx = Math.max(0.01, maxX - minX);
    var dy = Math.max(0.01, maxY - minY);
    var dz = Math.max(0.01, maxZ - minZ);
    var cx = (minX + maxX) * 0.5;
    var cy = (minY + maxY) * 0.5;

    var verts = new Float32Array(nTris * 9);
    var normals = new Float32Array(nTris * 3);
    var centroids = new Float32Array(nTris * 3);

    for (var t = 0; t < nTris; t += 1) {
      var s = t * 9;
      var ax = rawVerts[s] - cx;
      var ay = rawVerts[s + 1] - cy;
      var az = rawVerts[s + 2] - minZ;

      var bx = rawVerts[s + (flipWinding ? 6 : 3)] - cx;
      var by = rawVerts[s + (flipWinding ? 7 : 4)] - cy;
      var bz = rawVerts[s + (flipWinding ? 8 : 5)] - minZ;

      var ex = rawVerts[s + (flipWinding ? 3 : 6)] - cx;
      var ey = rawVerts[s + (flipWinding ? 4 : 7)] - cy;
      var ez = rawVerts[s + (flipWinding ? 5 : 8)] - minZ;

      verts[s] = ax; verts[s + 1] = ay; verts[s + 2] = az;
      verts[s + 3] = bx; verts[s + 4] = by; verts[s + 5] = bz;
      verts[s + 6] = ex; verts[s + 7] = ey; verts[s + 8] = ez;

      var ux = bx - ax, uy = by - ay, uz = bz - az;
      var vx = ex - ax, vy = ey - ay, vz = ez - az;
      var nx = uy * vz - uz * vy;
      var ny = uz * vx - ux * vz;
      var nz = ux * vy - uy * vx;
      var len = Math.hypot(nx, ny, nz) || 1;
      normals[t * 3] = nx / len;
      normals[t * 3 + 1] = ny / len;
      normals[t * 3 + 2] = nz / len;

      centroids[t * 3] = (ax + bx + ex) / 3;
      centroids[t * 3 + 1] = (ay + by + ey) / 3;
      centroids[t * 3 + 2] = (az + bz + ez) / 3;
    }

    var volCm3 = Math.abs(signedVol6) / 6000;
    return {
      nTris: nTris,
      verts: verts,
      normals: normals,
      centroids: centroids,
      bboxMm: [dx, dy, dz],
      centerZ: dz * 0.5,
      radius: Math.max(5, Math.hypot(dx, dy, dz) * 0.5),
      volumeCm3: volCm3,
      isSchematic: Boolean(isSchematic)
    };
  }

  function parseStlBuffer(buffer) {
    var raw = parseBinaryStl(buffer) || parseAsciiStl(buffer);
    if (!raw) return null;
    return buildMeshFromRawVerts(raw, false);
  }

  function pushTri(arr, a, b, c) {
    arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }

  function addPrism(arr, ringBot, ringTop) {
    var n = ringBot.length;
    var cx = 0, cy = 0, zBot = ringBot[0][2], zTop = ringTop[0][2];
    for (var i = 0; i < n; i += 1) {
      cx += ringBot[i][0];
      cy += ringBot[i][1];
    }
    cx /= n;
    cy /= n;
    var cBot = [cx, cy, zBot];
    var cTop = [cx, cy, zTop];

    for (var k = 0; k < n; k += 1) {
      var next = (k + 1) % n;
      var b0 = ringBot[k];
      var b1 = ringBot[next];
      var t0 = ringTop[k];
      var t1 = ringTop[next];
      // Side quad (outward CCW)
      pushTri(arr, b0, b1, t1);
      pushTri(arr, b0, t1, t0);
      // Bottom cap (downward normal -Z)
      pushTri(arr, cBot, b1, b0);
      // Top cap (upward normal +Z)
      pushTri(arr, cTop, t0, t1);
    }
  }

  function polygonRing(sides, rx, ry, z, rotOffset) {
    var pts = [];
    var off = rotOffset || 0;
    for (var i = 0; i < sides; i += 1) {
      var a = off + (i * 2 * Math.PI) / sides;
      pts.push([rx * Math.cos(a), ry * Math.sin(a), z]);
    }
    return pts;
  }

  function boxRing(hx, hy, z) {
    return [
      [-hx, -hy, z],
      [hx, -hy, z],
      [hx, hy, z],
      [-hx, hy, z]
    ];
  }

  function buildSchematicMesh(partObj) {
    var bbox = (partObj && partObj.bboxMm) || [60, 40, 20];
    var dx = Math.max(4, Number(bbox[0]) || 60);
    var dy = Math.max(4, Number(bbox[1]) || 40);
    var dz = Math.max(4, Number(bbox[2]) || 20);
    var id = String((partObj && partObj.id) || '').toLowerCase();
    var arr = [];

    if (id.indexOf('hex_plate') !== -1 || id.indexOf('motion_plate') !== -1) {
      var rx = dx * 0.5;
      var ry = dy * 0.5;
      addPrism(arr, polygonRing(6, rx, ry, 0, 0), polygonRing(6, rx, ry, dz * 0.68, 0));
      addPrism(
        arr,
        polygonRing(6, rx * 0.72, ry * 0.72, dz * 0.68, 0),
        polygonRing(6, rx * 0.7, ry * 0.7, dz, 0)
      );
    } else if (id.indexOf('pedestal') !== -1 || id.indexOf('spacer') !== -1 || id.indexOf('foot') !== -1) {
      var r0 = dx * 0.5;
      var r1 = id.indexOf('foot') !== -1 ? dx * 0.34 : dx * 0.42;
      var flangeH = id.indexOf('pedestal') !== -1 ? dz * 0.52 : dz;
      addPrism(arr, polygonRing(16, r0, dy * 0.5, 0, 0), polygonRing(16, r1, (dy * 0.5) * (r1 / r0), flangeH, 0));
      if (id.indexOf('pedestal') !== -1) {
        addPrism(
          arr,
          polygonRing(16, r0 * 0.4, dy * 0.2, flangeH, 0),
          polygonRing(16, r0 * 0.38, dy * 0.19, dz, 0)
        );
      }
    } else {
      var hx = dx * 0.5;
      var hy = dy * 0.5;
      var baseH = dz * 0.74;
      addPrism(arr, boxRing(hx, hy, 0), boxRing(hx * 0.96, hy * 0.96, baseH));
      addPrism(
        arr,
        boxRing(hx * 0.55, hy * 0.6, baseH),
        boxRing(hx * 0.5, hy * 0.55, dz)
      );
    }

    return buildMeshFromRawVerts(new Float32Array(arr), true);
  }

  function mount(containerEl, options) {
    if (!containerEl) throw new Error('HexapodViewer3D.mount requires a container element.');
    var opts = options || {};
    var destroyed = false;
    var activeBuildId = opts.initialBuildId === 'hex6p' ? 'hex6p' : 'ar6s';
    var activePart = null;
    var activeMesh = null;
    var wireframe = false;
    var autoSpin = false;
    var localCache = {};

    var cam = {
      yaw: -0.68,
      pitch: 0.46,
      dist: 1.0
    };

    var pointer = {
      dragging: false,
      id: null,
      lastX: 0,
      lastY: 0
    };

    var animRaf = 0;
    var lastFrameTs = 0;
    var needsDraw = true;

    // Build DOM
    containerEl.replaceChildren();
    var rootEl = el('div', { className: 'hx-v3d-shell' });

    var titleEl = el('span', { className: 'hx-v3d-title', textContent: 'Select a part' });
    var statusBadgeEl = el('span', { className: 'hx-v3d-badge', textContent: 'Ready' });
    var fileInputEl = el('input', {
      type: 'file',
      accept: '.stl',
      className: 'hx-v3d-file-input',
      'aria-label': 'Load local STL file'
    });

    var wireBtn = el('button', {
      type: 'button',
      className: 'hx-v3d-btn',
      'aria-pressed': 'false',
      textContent: 'Wireframe',
      onClick: function () {
        setWireframe(!wireframe);
      }
    });
    var spinBtn = el('button', {
      type: 'button',
      className: 'hx-v3d-btn',
      'aria-pressed': 'false',
      textContent: 'Auto-Spin',
      onClick: function () {
        setAutoSpin(!autoSpin);
      }
    });
    var resetBtn = el('button', {
      type: 'button',
      className: 'hx-v3d-btn',
      textContent: 'Reset View',
      onClick: resetView
    });
    var uploadBtn = el('button', {
      type: 'button',
      className: 'hx-v3d-btn',
      textContent: 'Load .stl',
      onClick: function () {
        fileInputEl.click();
      }
    });

    var toolbarEl = el('div', { className: 'hx-v3d-bar' }, [
      el('div', { className: 'hx-v3d-bar-left' }, [titleEl, statusBadgeEl]),
      el('div', { className: 'hx-v3d-bar-right' }, [wireBtn, spinBtn, resetBtn, uploadBtn, fileInputEl])
    ]);

    var canvasEl = el('canvas', {
      className: 'hx-v3d-canvas',
      'aria-label': 'Interactive 3D STL part viewer — drag to orbit, scroll to zoom'
    });
    var ctx = canvasEl.getContext('2d');

    var noticeEl = el('div', { className: 'hx-v3d-notice', hidden: 'hidden' });
    var stageEl = el('div', { className: 'hx-v3d-stage' }, [canvasEl, noticeEl]);

    var metaFileEl = el('strong', { textContent: '—' });
    var metaTrisEl = el('strong', { textContent: '—' });
    var metaBboxEl = el('strong', { textContent: '—' });
    var metaVolEl = el('strong', { textContent: '—' });
    var metaMassEl = el('strong', { textContent: '—' });
    var metaTimeEl = el('strong', { textContent: '—' });
    var metaNotesEl = el('p', { className: 'hx-v3d-notes', textContent: '—' });

    var metaGridEl = el('div', { className: 'hx-v3d-meta' }, [
      el('div', { className: 'hx-v3d-meta-grid' }, [
        el('div', null, [el('span', { textContent: 'STL File' }), metaFileEl]),
        el('div', null, [el('span', { textContent: 'Triangles' }), metaTrisEl]),
        el('div', null, [el('span', { textContent: 'Dimensions (X×Y×Z)' }), metaBboxEl]),
        el('div', null, [el('span', { textContent: 'Solid Volume' }), metaVolEl]),
        el('div', null, [el('span', { textContent: 'PLA+ Mass' }), metaMassEl]),
        el('div', null, [el('span', { textContent: 'Est. Print Time' }), metaTimeEl])
      ]),
      metaNotesEl
    ]);

    rootEl.appendChild(toolbarEl);
    rootEl.appendChild(stageEl);
    rootEl.appendChild(metaGridEl);
    containerEl.appendChild(rootEl);

    function showNotice(text, includePickButton) {
      noticeEl.replaceChildren();
      if (!text) {
        noticeEl.setAttribute('hidden', 'hidden');
        return;
      }
      noticeEl.removeAttribute('hidden');
      noticeEl.appendChild(el('span', { textContent: text }));
      if (includePickButton) {
        noticeEl.appendChild(
          el('button', {
            type: 'button',
            className: 'hx-v3d-btn sm',
            textContent: 'Load local .stl file',
            onClick: function () {
              fileInputEl.click();
            }
          })
        );
      }
    }

    function updateMetadata(partObj, mesh) {
      var p = partObj || {};
      var bbox = (mesh && mesh.bboxMm) || p.bboxMm || [0, 0, 0];
      var tris = mesh && !mesh.isSchematic ? mesh.nTris : p.triangles || (mesh ? mesh.nTris : 0);
      var vol = mesh && !mesh.isSchematic && mesh.volumeCm3 > 0 ? mesh.volumeCm3 : p.volumeCm3 || 0;

      titleEl.textContent = p.name || p.file || 'Local STL Part';
      metaFileEl.textContent = p.file || 'Local disk file';
      metaTrisEl.textContent = Number(tris || 0).toLocaleString();
      metaBboxEl.textContent =
        Number(bbox[0]).toFixed(1) + ' × ' + Number(bbox[1]).toFixed(1) + ' × ' + Number(bbox[2]).toFixed(1) + ' mm';
      metaVolEl.textContent = Number(vol).toFixed(2) + ' cm³';

      if (p.massEachG !== undefined) {
        var qty = Number(p.printQty) || 1;
        metaMassEl.textContent =
          qty > 1
            ? p.massEachG.toFixed(1) + ' g ea (' + Number(p.massTotalG).toFixed(1) + ' g ×' + qty + ')'
            : p.massEachG.toFixed(1) + ' g';
      } else {
        metaMassEl.textContent = '—';
      }

      if (p.printMinutesEach !== undefined) {
        var q2 = Number(p.printQty) || 1;
        metaTimeEl.textContent =
          q2 > 1
            ? formatMinutes(p.printMinutesEach) + ' ea (' + formatMinutes(p.printMinutesTotal) + ' ×' + q2 + ')'
            : formatMinutes(p.printMinutesEach);
      } else {
        metaTimeEl.textContent = '—';
      }

      metaNotesEl.textContent = p.notes || 'Drag canvas to orbit · Scroll to zoom · Double-click to reset view.';
    }

    function syncCanvasSize() {
      var rect = canvasEl.getBoundingClientRect();
      var dpr = Math.min(2, root.devicePixelRatio || 1);
      var w = Math.max(300, Math.round(rect.width * dpr));
      var h = Math.max(220, Math.round(rect.height * dpr));
      if (canvasEl.width !== w || canvasEl.height !== h) {
        canvasEl.width = w;
        canvasEl.height = h;
        needsDraw = true;
      }
      return { w: w, h: h, dpr: dpr };
    }

    // Scratch buffers reused across frames
    var sortIndices = new Int32Array(0);
    var triDepths = new Float32Array(0);
    var projCoords = new Float32Array(0);
    var triShades = new Float32Array(0);

    function ensureScratchBuffers(nTris) {
      if (sortIndices.length < nTris) {
        sortIndices = new Int32Array(nTris);
        triDepths = new Float32Array(nTris);
        projCoords = new Float32Array(nTris * 6);
        triShades = new Float32Array(nTris);
      }
    }

    function renderScene() {
      if (destroyed || !ctx) return;
      var dims = syncCanvasSize();
      var w = dims.w;
      var h = dims.h;
      var dpr = dims.dpr;
      var accent = ACCENTS[activeBuildId] || ACCENTS.ar6s;

      // Subtle blueprint backdrop
      var grad = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      grad.addColorStop(0, '#131f2e');
      grad.addColorStop(1, '#090e14');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (!activeMesh) return;

      var mesh = activeMesh;
      var targetZ = mesh.centerZ;
      var radius = mesh.radius;

      var cp = Math.cos(cam.pitch);
      var sp = Math.sin(cam.pitch);
      var cy = Math.cos(cam.yaw);
      var sy = Math.sin(cam.yaw);

      // Camera unit vector from origin to eye
      var ex = cp * cy;
      var ey = cp * sy;
      var ez = sp;

      // Forward direction (eye -> origin)
      var fx = -ex, fy = -ey, fz = -ez;

      // Right = normalize(cross(fwd, worldUp(0,0,1)))
      var rx = fy;
      var ry = -fx;
      var rz = 0;
      var rLen = Math.hypot(rx, ry) || 1;
      rx /= rLen;
      ry /= rLen;

      // Up = cross(right, fwd)
      var ux = ry * fz - rz * fy;
      var uy = rz * fx - rx * fz;
      var uz = rx * fy - ry * fx;

      var camDist = radius * 3.15 * cam.dist;
      var focal = Math.min(w, h) * 1.18;
      var cx2 = w * 0.5;
      var cy2 = h * 0.52;

      function projectPoint(px, py, pz) {
        var dx = px;
        var dy = py;
        var dz = pz - targetZ;
        var vx = dx * rx + dy * ry + dz * rz;
        var vy = dx * ux + dy * uy + dz * uz;
        var vz = dx * fx + dy * fy + dz * fz;
        var depth = camDist + vz;
        if (depth < 0.25) depth = 0.25;
        return [cx2 + (vx / depth) * focal, cy2 - (vy / depth) * focal, vz];
      }

      // 1. Ground blueprint grid at Z = 0
      var maxFoot = Math.max(mesh.bboxMm[0], mesh.bboxMm[1], 40);
      var step = maxFoot > 160 ? 25 : maxFoot > 80 ? 15 : 10;
      var halfExtent = Math.ceil((maxFoot * 0.72) / step) * step;
      if (halfExtent < step * 3) halfExtent = step * 3;

      ctx.lineWidth = 1 * dpr;
      for (var g = -halfExtent; g <= halfExtent; g += step) {
        var isAxis = Math.abs(g) < 0.001;
        ctx.strokeStyle = isAxis ? 'rgba(82, 219, 250, 0.22)' : 'rgba(138, 165, 194, 0.10)';
        var a0 = projectPoint(-halfExtent, g, 0);
        var a1 = projectPoint(halfExtent, g, 0);
        ctx.beginPath();
        ctx.moveTo(a0[0], a0[1]);
        ctx.lineTo(a1[0], a1[1]);
        ctx.stroke();

        var b0 = projectPoint(g, -halfExtent, 0);
        var b1 = projectPoint(g, halfExtent, 0);
        ctx.beginPath();
        ctx.moveTo(b0[0], b0[1]);
        ctx.lineTo(b1[0], b1[1]);
        ctx.stroke();
      }

      // 2. Transform triangles, cull backfaces, and compute lighting
      var nTris = mesh.nTris;
      ensureScratchBuffers(nTris);
      var verts = mesh.verts;
      var normals = mesh.normals;
      var centroids = mesh.centroids;

      // Key light & rim light in world space relative to camera
      var klx = 0.48 * rx + 0.72 * ux - 0.50 * fx;
      var kly = 0.48 * ry + 0.72 * uy - 0.50 * fy;
      var klz = 0.48 * rz + 0.72 * uz - 0.50 * fz;
      var kLen = Math.hypot(klx, kly, klz) || 1;
      klx /= kLen; kly /= kLen; klz /= kLen;

      var rlx = -0.58 * rx + 0.24 * ux + 0.78 * fx;
      var rly = -0.58 * ry + 0.24 * uy + 0.78 * fy;
      var rlz = -0.58 * rz + 0.24 * uz + 0.78 * fz;
      var rLenL = Math.hypot(rlx, rly, rlz) || 1;
      rlx /= rLenL; rly /= rLenL; rlz /= rLenL;

      var eyeWorldX = ex * camDist;
      var eyeWorldY = ey * camDist;
      var eyeWorldZ = targetZ + ez * camDist;

      var visibleCount = 0;
      for (var t = 0; t < nTris; t += 1) {
        var nBase = t * 3;
        var nx = normals[nBase], ny = normals[nBase + 1], nz = normals[nBase + 2];
        var cxw = centroids[nBase], cyw = centroids[nBase + 1], czw = centroids[nBase + 2];

        // View vector from centroid to eye
        var toEyeX = eyeWorldX - cxw;
        var toEyeY = eyeWorldY - cyw;
        var toEyeZ = eyeWorldZ - czw;
        var facing = nx * toEyeX + ny * toEyeY + nz * toEyeZ;

        if (!wireframe && facing <= 0) continue;

        var vBase = t * 9;
        var p0 = projectPoint(verts[vBase], verts[vBase + 1], verts[vBase + 2]);
        var p1 = projectPoint(verts[vBase + 3], verts[vBase + 4], verts[vBase + 5]);
        var p2 = projectPoint(verts[vBase + 6], verts[vBase + 7], verts[vBase + 8]);

        var cBase = visibleCount * 6;
        projCoords[cBase] = p0[0];
        projCoords[cBase + 1] = p0[1];
        projCoords[cBase + 2] = p1[0];
        projCoords[cBase + 3] = p1[1];
        projCoords[cBase + 4] = p2[0];
        projCoords[cBase + 5] = p2[1];

        sortIndices[visibleCount] = visibleCount;
        triDepths[visibleCount] = (p0[2] + p1[2] + p2[2]) / 3;

        var kd = Math.max(0, nx * klx + ny * kly + nz * klz);
        var kr = Math.max(0, nx * rlx + ny * rly + nz * rlz);
        triShades[visibleCount] = clamp(0.24 + 0.62 * kd + 0.24 * kr, 0.14, 1.0);
        visibleCount += 1;
      }

      // Painter's sort back-to-front (descending depth)
      var order = sortIndices.subarray(0, visibleCount);
      order.sort(function (a, b) {
        return triDepths[b] - triDepths[a];
      });

      var ar = accent.rgb[0], ag = accent.rgb[1], ab = accent.rgb[2];
      var baseR = 20, baseG = 34, baseB = 50;

      for (var k = 0; k < visibleCount; k += 1) {
        var idx = order[k];
        var s = triShades[idx];
        var cr = Math.round(baseR + (ar - baseR) * s * 0.85);
        var cg = Math.round(baseG + (ag - baseG) * s * 0.85);
        var cb = Math.round(baseB + (ab - baseB) * s * 0.85);

        var pIdx = idx * 6;
        ctx.beginPath();
        ctx.moveTo(projCoords[pIdx], projCoords[pIdx + 1]);
        ctx.lineTo(projCoords[pIdx + 2], projCoords[pIdx + 3]);
        ctx.lineTo(projCoords[pIdx + 4], projCoords[pIdx + 5]);
        ctx.closePath();

        if (wireframe) {
          ctx.fillStyle = 'rgba(' + cr + ',' + cg + ',' + cb + ',0.24)';
          ctx.fill();
          ctx.strokeStyle = accent.edge;
          ctx.lineWidth = 0.85 * dpr;
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
          ctx.fill();
          // Subtle anti-seam stroke matches fill cleanly
          ctx.strokeStyle = mesh.isSchematic ? accent.edge : 'rgb(' + cr + ',' + cg + ',' + cb + ')';
          ctx.lineWidth = (mesh.isSchematic ? 0.9 : 0.45) * dpr;
          ctx.stroke();
        }
      }

      // 3. Bottom-left XYZ orientation triad
      var triadX = 42 * dpr;
      var triadY = h - 38 * dpr;
      var triadLen = 22 * dpr;
      var axes = [
        { vec: [1, 0, 0], label: 'X', color: '#ff897b' },
        { vec: [0, 1, 0], label: 'Y', color: '#5de6ac' },
        { vec: [0, 0, 1], label: 'Z', color: '#52dbfa' }
      ];
      ctx.font = Math.round(11 * dpr) + 'px ui-monospace, SFMono-Regular, Consolas, monospace';
      ctx.lineWidth = 2 * dpr;
      axes.forEach(function (ax) {
        var sx = ax.vec[0] * rx + ax.vec[1] * ry + ax.vec[2] * rz;
        var sy2 = ax.vec[0] * ux + ax.vec[1] * uy + ax.vec[2] * uz;
        var tx = triadX + sx * triadLen;
        var ty = triadY - sy2 * triadLen;
        ctx.strokeStyle = ax.color;
        ctx.beginPath();
        ctx.moveTo(triadX, triadY);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = ax.color;
        ctx.fillText(ax.label, tx + (sx >= 0 ? 4 * dpr : -10 * dpr), ty + (sy2 <= 0 ? 11 * dpr : -3 * dpr));
      });

      // Top-right scale hint
      ctx.fillStyle = 'rgba(161, 176, 195, 0.72)';
      ctx.textAlign = 'right';
      ctx.fillText('Grid: ' + step + ' mm', w - 14 * dpr, 22 * dpr);
      ctx.textAlign = 'left';
    }

    function tick(now) {
      if (destroyed) return;
      if (!lastFrameTs) lastFrameTs = now;
      var dt = Math.min(0.1, (now - lastFrameTs) / 1000);
      lastFrameTs = now;

      if (autoSpin && !pointer.dragging) {
        cam.yaw += dt * 0.42;
        needsDraw = true;
      }

      if (needsDraw) {
        needsDraw = false;
        renderScene();
      }

      if (autoSpin || needsDraw) {
        animRaf = root.requestAnimationFrame(tick);
      } else {
        animRaf = 0;
        lastFrameTs = 0;
      }
    }

    function requestRender() {
      needsDraw = true;
      if (!animRaf && !destroyed) {
        animRaf = root.requestAnimationFrame(tick);
      }
    }

    function setWireframe(flag) {
      wireframe = Boolean(flag);
      wireBtn.setAttribute('aria-pressed', String(wireframe));
      requestRender();
    }

    function setAutoSpin(flag) {
      autoSpin = Boolean(flag);
      spinBtn.setAttribute('aria-pressed', String(autoSpin));
      lastFrameTs = 0;
      requestRender();
    }

    function resetView() {
      cam.yaw = -0.68;
      cam.pitch = 0.46;
      cam.dist = 1.0;
      requestRender();
    }

    function applyMesh(partObj, mesh, statusText, noticeText, showPick) {
      activeMesh = mesh;
      statusBadgeEl.textContent = statusText;
      statusBadgeEl.className = 'hx-v3d-badge ' + (mesh.isSchematic ? 'schematic' : 'live');
      updateMetadata(partObj, mesh);
      showNotice(noticeText, showPick);
      requestRender();
    }

    function loadLocalFile(file) {
      if (!file) return Promise.resolve(false);
      return file.arrayBuffer().then(function (buf) {
        var mesh = parseStlBuffer(buf);
        if (!mesh) {
          showNotice('Could not parse "' + file.name + '" as Binary or ASCII STL.', true);
          return false;
        }
        var partMeta = activePart
          ? Object.assign({}, activePart, { file: file.name })
          : { name: file.name, file: file.name, bboxMm: mesh.bboxMm, triangles: mesh.nTris, volumeCm3: mesh.volumeCm3 };
        if (activePart && activePart.id) {
          localCache[activePart.id] = { mesh: mesh, fileName: file.name };
        }
        applyMesh(partMeta, mesh, 'Local STL', null, false);
        return true;
      });
    }

    function loadPart(partObj, buildId) {
      if (buildId && ACCENTS[buildId]) {
        activeBuildId = buildId;
      }
      activePart = partObj || null;
      if (!partObj) return Promise.resolve();

      if (partObj.id && localCache[partObj.id]) {
        var cached = localCache[partObj.id];
        applyMesh(partObj, cached.mesh, 'Local STL (' + cached.fileName + ')', null, false);
        return Promise.resolve();
      }

      // Show schematic immediately while fetching real STL over HTTP
      var fallbackMesh = buildSchematicMesh(partObj);
      applyMesh(partObj, fallbackMesh, 'Loading STL…', null, false);

      var targetFile = partObj.file;
      if (!targetFile || typeof root.fetch !== 'function') {
        applyMesh(
          partObj,
          fallbackMesh,
          'Offline schematic',
          'Offline preview schematic (bbox scaled). Load a local .stl file to inspect triangles.',
          true
        );
        return Promise.resolve();
      }

      return root
        .fetch('./' + targetFile)
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.arrayBuffer();
        })
        .then(function (buf) {
          if (destroyed || activePart !== partObj) return;
          var parsed = parseStlBuffer(buf);
          if (!parsed) throw new Error('Invalid STL data');
          applyMesh(partObj, parsed, partObj.manifold ? '2-Manifold STL' : 'Loaded STL', null, false);
        })
        .catch(function () {
          if (destroyed || activePart !== partObj) return;
          applyMesh(
            partObj,
            fallbackMesh,
            'Offline schematic',
            'file:// blocked direct STL fetch — showing bbox-scaled 3D schematic. Pick or drop .stl below:',
            true
          );
        });
    }

    // Pointer + Wheel + Drag-Drop listeners
    canvasEl.addEventListener('pointerdown', function (ev) {
      pointer.dragging = true;
      pointer.id = ev.pointerId;
      pointer.lastX = ev.clientX;
      pointer.lastY = ev.clientY;
      try {
        canvasEl.setPointerCapture(ev.pointerId);
      } catch (_e) {}
    });

    canvasEl.addEventListener('pointermove', function (ev) {
      if (!pointer.dragging || ev.pointerId !== pointer.id) return;
      var dx = ev.clientX - pointer.lastX;
      var dy = ev.clientY - pointer.lastY;
      pointer.lastX = ev.clientX;
      pointer.lastY = ev.clientY;
      cam.yaw -= dx * 0.011;
      cam.pitch = clamp(cam.pitch + dy * 0.011, -1.38, 1.48);
      requestRender();
    });

    function endDrag(ev) {
      if (ev.pointerId === pointer.id) {
        pointer.dragging = false;
        pointer.id = null;
      }
    }
    canvasEl.addEventListener('pointerup', endDrag);
    canvasEl.addEventListener('pointercancel', endDrag);
    canvasEl.addEventListener('dblclick', resetView);

    canvasEl.addEventListener(
      'wheel',
      function (ev) {
        ev.preventDefault();
        var factor = Math.exp(ev.deltaY * 0.0012);
        cam.dist = clamp(cam.dist * factor, 0.42, 3.2);
        requestRender();
      },
      { passive: false }
    );

    stageEl.addEventListener('dragover', function (ev) {
      ev.preventDefault();
      stageEl.classList.add('dragover');
    });
    stageEl.addEventListener('dragleave', function () {
      stageEl.classList.remove('dragover');
    });
    stageEl.addEventListener('drop', function (ev) {
      ev.preventDefault();
      stageEl.classList.remove('dragover');
      var file = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (file) loadLocalFile(file);
    });

    fileInputEl.addEventListener('change', function () {
      var file = fileInputEl.files && fileInputEl.files[0];
      if (file) loadLocalFile(file);
      fileInputEl.value = '';
    });

    var resizeObserver = null;
    if (typeof root.ResizeObserver === 'function') {
      resizeObserver = new root.ResizeObserver(function () {
        requestRender();
      });
      resizeObserver.observe(canvasEl);
    } else {
      root.addEventListener('resize', requestRender);
    }

    function destroy() {
      destroyed = true;
      if (animRaf) root.cancelAnimationFrame(animRaf);
      if (resizeObserver) resizeObserver.disconnect();
      else root.removeEventListener('resize', requestRender);
      containerEl.replaceChildren();
    }

    return {
      loadPart: loadPart,
      setWireframe: setWireframe,
      setAutoSpin: setAutoSpin,
      resetView: resetView,
      loadLocalFile: loadLocalFile,
      destroy: destroy
    };
  }

  root.HexapodViewer3D = {
    mount: mount,
    parseStlBuffer: parseStlBuffer
  };
})(typeof window !== 'undefined' ? window : globalThis);
