/*
 * Hexapod.info Main Workbench Application (assets/app.js)
 * Zero-dependency ES6 frontend wiring Flagship Cards, Tier-Aware Kinematics Sim,
 * 3D STL CAD Explorer, Low/Medium/High BOM Cost Sheets, Zero-Pi Vision Pipeline,
 * and Progress / Team Edit Studio integration.
 */
(function (root) {
  'use strict';

  var OWNED_STORAGE_KEY = 'hexapod_bom_owned_v1';
  var RAD = Math.PI / 180;
  var DEG = 180 / Math.PI;

  var COLORS = {
    amber: '#ffb44c',
    cyan: '#52dbfa',
    green: '#5de6ac',
    red: '#ff897b',
    grey: '#9aafc5',
    ink: '#0d151f'
  };

  var ACCESS_FIELDS = [
    { key: 'githubUsernameConfirmed', label: 'GitHub username confirmed (LegionsEnd)' },
    { key: 'collaboratorInvited', label: 'Collaborator invite & repo access set (LegionsEnd / JCisIT)' },
    { key: 'studentPackApplied', label: 'GitHub Student Developer Pack applied (@oregonstate.edu)' },
    { key: 'branchProtectionSet', label: 'Branch protection seatbelt enabled on main' },
    { key: 'customDomainDns', label: 'Custom domain DNS ready for hexapod.info (no CNAME before DNS)' },
    { key: 'driveFoldersCreated', label: 'Google Drive Hexapod.info folders created & shared' }
  ];

  var VISION_STAGES = [
    'Clamp the webcam overhead looking straight down at the desk or Stewart top plate. Your existing laptop and webcam add $0 to the hardware BOM.',
    'opencv-python detects a colored block (AR-6S) or orange ping-pong ball (HEX-6P), optionally uses YOLOv8n (--yolo), and maps pixels to millimeters via a 4-corner cv2.aruco homography.',
    'The Python bridge verifies reachability and previews a firmware command (J,... for AR-6S or P,... for HEX-6P). Press Space for a single manual send over pyserial at 115200 baud.',
    'Arduino UNO R4 / ESP32 parses the command, clamps soft limits, checks Stewart IK reachability (ERR,reach if unreachable), and slews channels 0–5 on the PCA9685 at 50 Hz.',
    'PWM signals only set target angle. Servo power MUST come from an external 5V–6V 10A PSU wired through an inline >=10 A DC E-stop switch with common ground to Arduino GND.'
  ];

  var AR6S_SLIDER_DEFS = [
    { label: 'Target reach X', unit: 'mm', min: 60, max: 400, step: 1 },
    { label: 'Height Z (above shoulder)', unit: 'mm', min: 0, max: 300, step: 1 },
    { label: 'Base yaw', unit: '°', min: -70, max: 70, step: 1 },
    { label: 'Wrist pitch', unit: '°', min: -90, max: 60, step: 1 },
    { label: 'Gripper open', unit: '°', min: 40, max: 120, step: 1 },
    { label: 'Payload', unit: 'g', min: 0, max: 250, step: 5 }
  ];

  var HEX6P_SLIDER_DEFS = [
    { label: 'Surge (dx)', unit: 'mm', min: -60, max: 60, step: 1 },
    { label: 'Sway (dy)', unit: 'mm', min: -60, max: 60, step: 1 },
    { label: 'Heave (dz)', unit: 'mm', min: -50, max: 50, step: 1 },
    { label: 'Roll', unit: '°', min: -30, max: 30, step: 1 },
    { label: 'Pitch', unit: '°', min: -30, max: 30, step: 1 },
    { label: 'Yaw', unit: '°', min: -40, max: 40, step: 1 }
  ];

  var AR6S_DEFAULT_POSES = {
    low: [200, 120, 0, -35, 75, 50],
    medium: [270, 90, 0, -25, 75, 100],
    high: [300, 90, 0, -20, 75, 200]
  };

  var HEX6P_DEFAULT_POSE = [0, 0, 0, 6, -6, 0];

  function deepClone(obj) {
    return obj ? JSON.parse(JSON.stringify(obj)) : obj;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function all(selector) {
    return Array.from(document.querySelectorAll(selector));
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined) return;
        if (k === 'className') node.className = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k === 'value') node.value = v;
        else if (k === 'checked') node.checked = Boolean(v);
        else if (k === 'disabled') node.disabled = Boolean(v);
        else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
      });
    }
    return node;
  }

  function fmtUsd(val) {
    return '$' + Number(val || 0).toFixed(2);
  }

  function fmtMinutes(mins) {
    var m = Math.max(0, Math.round(Number(mins) || 0));
    var h = Math.floor(m / 60);
    var rem = m % 60;
    return h > 0 ? h + 'h ' + rem + 'm' : rem + 'm';
  }

  function loadOwnedMap() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(OWNED_STORAGE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function saveOwnedMap(map) {
    try {
      if (root.localStorage) {
        root.localStorage.setItem(OWNED_STORAGE_KEY, JSON.stringify(map));
      }
    } catch (_err) {}
  }

  function copyCommand(text, btn) {
    if (!btn) return;
    var done = function (ok) {
      var prev = btn.textContent;
      btn.textContent = ok ? 'Copied!' : 'Press Ctrl+C';
      setTimeout(function () {
        if (btn) btn.textContent = prev;
      }, 1500);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        function () { done(true); },
        function () { done(false); }
      );
      return;
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      done(ok);
    } catch (_err) {
      done(false);
    }
  }

  // Bootstrap data from offline bundle first
  var fallback = root.__HEXAPOD_FALLBACK__ || {};
  var state = {
    buildsData: deepClone(fallback.builds || { printRates: {}, builds: {}, referenceRepos: [], parkedBuilds: [] }),
    manifests: deepClone(fallback.manifests || {}),
    liveProgress: deepClone(fallback.progress || { updated: '2026-12-16', milestones: [], log: [], parts: [] }),
    progressData: deepClone(fallback.progress || { updated: '2026-12-16', milestones: [], log: [], parts: [] }),
    progressSource: 'Offline snapshot',
    activeBuild: 'ar6s',
    activeTier: 'medium',
    cadBuild: 'ar6s',
    cadSelectedPartId: null,
    printSource: 'osu_club',
    alreadyOwnAr6s: false,
    ownedMap: loadOwnedMap(),
    simPose: {
      ar6s: AR6S_DEFAULT_POSES.medium.slice(),
      hex6p: HEX6P_DEFAULT_POSE.slice()
    },
    waveActive: false,
    waveRaf: 0,
    viewer3d: null
  };

  if (state.liveProgress.selectedBuild === 'hex6p') {
    state.activeBuild = 'hex6p';
    state.cadBuild = 'hex6p';
  }
  if (['low', 'medium', 'high'].indexOf(state.liveProgress.selectedTier) !== -1) {
    state.activeTier = state.liveProgress.selectedTier;
    state.simPose.ar6s = (AR6S_DEFAULT_POSES[state.activeTier] || AR6S_DEFAULT_POSES.medium).slice();
  }

  // ===========================================================================
  // SECTION 1: FLAGSHIP CARDS & PARKED BUILDS
  // ===========================================================================
  function renderFlagshipCards() {
    var buildsMap = state.buildsData.builds || {};
    ['ar6s', 'hex6p'].forEach(function (buildId) {
      var build = buildsMap[buildId];
      var card = $('card-' + buildId);
      if (!build || !card) return;
      card.classList.toggle('selected', state.activeBuild === buildId);

      var manifest = state.manifests[buildId];
      var cadBadge = $('badge-cad-' + buildId);
      if (cadBadge && manifest && manifest.totals) {
        var t = manifest.totals;
        var bed = manifest.bedMinMm || [220, 220];
        var partsText = t.totalPrintedParts > t.uniqueFiles
          ? t.uniqueFiles + ' STLs (' + t.totalPrintedParts + ' parts)'
          : t.uniqueFiles + ' STLs';
        cadBadge.replaceChildren(
          document.createTextNode(partsText + ' · '),
          el('b', { textContent: Number(t.totalMassG).toFixed(1) + ' g' }),
          document.createTextNode(' · ' + (t.totalPrintMinutes / 60).toFixed(1) + 'h · ' + bed[0] + '×' + bed[1] + ' mm bed')
        );
      }

      var strip = $('tiers-' + buildId);
      if (strip && build.tiers) {
        strip.replaceChildren();
        ['low', 'medium', 'high'].forEach(function (tierKey) {
          var tier = build.tiers[tierKey];
          if (!tier) return;
          var shortName = tierKey === 'low' ? 'Low' : tierKey === 'medium' ? 'Medium' : 'High';
          var subHint = buildId === 'hex6p'
            ? fmtUsd(tier.addOnTotalUsd) + ' add-on'
            : (tier.simLimits ? tier.simLimits.maxReachMm + 'mm / ' + tier.simLimits.maxPayloadG + 'g' : '');

          var chip = el(
            'button',
            {
              type: 'button',
              className: 'tier-chip',
              onClick: function () {
                setBuildAndTier(buildId, tierKey);
                $('bom').scrollIntoView({ behavior: 'smooth' });
              }
            },
            [
              el('small', { textContent: shortName }),
              el('strong', { textContent: fmtUsd(tier.computedTotalUsd) }),
              el('span', { textContent: subHint })
            ]
          );
          strip.appendChild(chip);
        });
      }
    });
  }

  function renderParkedBuilds() {
    var container = $('parkedList');
    if (!container) return;
    container.replaceChildren();
    var parked = state.buildsData.parkedBuilds || [];
    parked.forEach(function (item) {
      var costStr = item.estimatedCostUsd
        ? '~$' + item.estimatedCostUsd + (item.estimated ? ' (?)' : '')
        : 'TBD';
      var card = el('article', { className: 'parked-card' }, [
        el('div', { className: 'parked-card-head' }, [
          el('strong', { textContent: item.code }),
          el('span', { textContent: costStr })
        ]),
        el('h4', { textContent: item.name }),
        el('p', { textContent: item.reason }),
        item.url
          ? el('a', {
              href: item.url,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'small mono',
              textContent: 'Reference link ↗'
            })
          : null
      ]);
      container.appendChild(card);
    });
  }

  // ===========================================================================
  // SECTION 2: TIER-AWARE KINEMATICS SIMULATOR
  // ===========================================================================
  var plotCanvas = $('plot');
  var plotCtx = plotCanvas ? plotCanvas.getContext('2d') : null;
  if (plotCtx) {
    plotCtx.scale(2, 2);
  }

  function cPath(points, stroke, width, fill, dash) {
    if (!plotCtx) return;
    plotCtx.beginPath();
    plotCtx.setLineDash(dash || []);
    plotCtx.lineWidth = width || 1;
    plotCtx.lineJoin = plotCtx.lineCap = 'round';
    points.forEach(function (pt, idx) {
      if (idx === 0) plotCtx.moveTo(pt[0], pt[1]);
      else plotCtx.lineTo(pt[0], pt[1]);
    });
    if (fill) {
      plotCtx.closePath();
      plotCtx.fillStyle = fill;
      plotCtx.fill();
    }
    plotCtx.strokeStyle = stroke;
    plotCtx.stroke();
    plotCtx.setLineDash([]);
  }

  function cCircle(pt, r, color, fill) {
    if (!plotCtx) return;
    plotCtx.beginPath();
    plotCtx.arc(pt[0], pt[1], r, 0, Math.PI * 2);
    plotCtx.fillStyle = fill || COLORS.ink;
    plotCtx.fill();
    plotCtx.strokeStyle = color;
    plotCtx.lineWidth = 2;
    plotCtx.stroke();
  }

  function cLabel(txt, x, y, color) {
    if (!plotCtx) return;
    plotCtx.fillStyle = color || COLORS.grey;
    plotCtx.font = '14px ui-monospace, SFMono-Regular, Consolas, monospace';
    plotCtx.fillText(String(txt), x, y);
  }

  function cGrid() {
    if (!plotCtx) return;
    plotCtx.clearRect(0, 0, 660, 370);
    for (var i = 0; i <= 660; i += 25) cPath([[i, 0], [i, 370]], '#192838', 1);
    for (var j = 0; j <= 370; j += 25) cPath([[0, j], [660, j]], '#192838', 1);
  }

  function cLink(a, b, color, w) {
    var width = w || 12;
    cPath([a, b], color, width);
    cPath([a, b], '#182a3d', Math.max(2, width - 4));
    cPath([a, b], color, 1);
  }

  function cJoint(pt, color, r) {
    cCircle(pt, r || 10, color);
    cCircle(pt, 3, color, color);
  }

  function getActiveTierObj(buildId) {
    var build = (state.buildsData.builds || {})[buildId || state.activeBuild];
    return build && build.tiers ? build.tiers[state.activeTier] : null;
  }

  function stopWave() {
    state.waveActive = false;
    if (state.waveRaf) {
      root.cancelAnimationFrame(state.waveRaf);
      state.waveRaf = 0;
    }
    var waveBtn = $('presetWaveBtn');
    if (waveBtn) waveBtn.setAttribute('aria-pressed', 'false');
  }

  function renderSimArm() {
    var pose = state.simPose.ar6s;
    var x = pose[0], z = pose[1], yaw = pose[2], deg = pose[3], grip = pose[4], g = pose[5];
    var tierObj = getActiveTierObj('ar6s');
    var limits = (tierObj && tierObj.simLimits) || {
      maxReachMm: 350,
      maxPayloadG: 100,
      shoulderTorqueKgCm: 24.5,
      elbowTorqueKgCm: 18.0,
      wristTorqueKgCm: 9.4,
      servoClass: 'DS3225MG + DS3218MG'
    };

    var p = deg * RAD;
    var wx = x - 100 * Math.cos(p);
    var wz = z - 100 * Math.sin(p);
    var d = (wx * wx + wz * wz - 130 * 130 - 120 * 120) / (2 * 130 * 120);

    var origin = [90, 330];
    var point = function (px, pz) {
      return [90 + px * 0.9, 330 - pz * 0.9];
    };
    var tip = point(x, z);

    // Tier workspace envelope arcs
    var arcs = [{ r: 400, color: COLORS.red, label: '400 mm overload' }];
    if (limits.maxReachMm < 350) {
      arcs.push({ r: 350, color: COLORS.red, label: '350 mm (fails MG996R)' });
    }
    arcs.push({ r: limits.maxReachMm, color: COLORS.green, label: limits.maxReachMm + ' mm (' + state.activeTier + ')' });

    arcs.forEach(function (arcCfg) {
      var pts = [];
      for (var a = 0; a <= 90; a += 2) {
        pts.push(point(arcCfg.r * Math.cos(a * RAD), arcCfg.r * Math.sin(a * RAD)));
      }
      cPath(pts, arcCfg.color, 1.6, '', [5, 6]);
    });

    cPath([[90, 12], origin, [495, 330]], COLORS.grey, 1.2);
    cLabel('Z', 65, 24);
    cLabel('X', 504, 336);
    for (var tick = 0; tick <= 400; tick += 100) {
      cLabel(tick, 80 + tick * 0.9, 353);
    }

    cLabel(limits.maxReachMm + ' mm tier cap', 465, 36, COLORS.green);
    if (limits.maxReachMm < 350) cLabel('350 mm (fails)', 465, 58, COLORS.red);
    cLabel('400 mm danger', 465, limits.maxReachMm < 350 ? 80 : 58, COLORS.red);

    // Base yaw dial
    cLabel('BASE YAW', 505, 126);
    cCircle([545, 188], 42, COLORS.grey);
    var needle = [545 + 35 * Math.sin(yaw * RAD), 188 - 35 * Math.cos(yaw * RAD)];
    cPath([[545, 188], needle], COLORS.amber, 3);
    cCircle(needle, 4, COLORS.amber, COLORS.amber);
    cLabel(yaw + '°', 528, 250, COLORS.amber);

    cPath([[tip[0], 330], tip, [90, tip[1]]], COLORS.grey, 1, '', [3, 5]);
    cCircle(tip, 8, COLORS.cyan);

    var report = $('simReport');
    if (Math.abs(d) > 1) {
      report.replaceChildren(
        el('strong', { className: 'warning', textContent: 'UNREACHABLE TARGET · Move inside the two-link workspace.' }),
        el('br'),
        document.createTextNode('Wrist distance ' + Math.hypot(wx, wz).toFixed(1) + ' mm · allowed 10–250 mm')
      );
      return;
    }

    var bend = Math.acos(d);
    var u = Math.atan2(wz, wx) + Math.atan2(120 * Math.sin(bend), 130 + 120 * d);
    var v = u - bend;
    var elbow = point(130 * Math.cos(u), 130 * Math.sin(u));
    var wrist = point(wx, wz);

    cLink(origin, elbow, COLORS.amber, 22);
    cLink(elbow, wrist, COLORS.amber, 17);
    cLink(wrist, tip, COLORS.cyan, 11);
    cJoint(origin, COLORS.amber, 13);
    cJoint(elbow, COLORS.amber, 11);
    cJoint(wrist, COLORS.amber, 9);

    [-1, 1].forEach(function (sign) {
      var off = sign * (grip - 35) * 0.18;
      var jaw = function (t) {
        return [tip[0] + t * Math.cos(p) + off * Math.sin(p), tip[1] - t * Math.sin(p) + off * Math.cos(p)];
      };
      cPath([jaw(-12), jaw(6)], COLORS.cyan, 3);
    });

    // Static gravity torque calculation (kg·cm)
    var handT = (0.0134 * 3 + 0.08 * 6 + (g / 1000) * 10) * Math.cos(p);
    var elbowT = (0.06 * 6 + (0.055 + 0.0134 + 0.08 + g / 1000) * 12) * Math.cos(v) + handT;
    var shoulderT = (0.08 * 6.5 + (0.06 + 0.06 + 0.055 + 0.0134 + 0.08 + g / 1000) * 13) * Math.cos(u) + elbowT;

    var angles = [90 + yaw, 30 + u * DEG, 20 + bend * DEG, 90 + (p - v) * DEG, 90, grip];
    var lowBounds = [20, 30, 20, 20, 20, 40];
    var highBounds = [160, 150, 160, 160, 160, 120];
    var travelOk = angles.every(function (ang, idx) {
      return ang >= lowBounds[idx] && ang <= highBounds[idx];
    });

    var reachMm = Math.hypot(x, z);
    var reachOk = reachMm <= limits.maxReachMm;
    var payloadOk = g <= limits.maxPayloadG;
    var shoulderOk = Math.abs(shoulderT) * 2 <= limits.shoulderTorqueKgCm;
    var elbowOk = Math.abs(elbowT) * 2 <= limits.elbowTorqueKgCm;
    var wristOk = Math.abs(handT) * 2 <= limits.wristTorqueKgCm;
    var torqueOk = shoulderOk && elbowOk && wristOk;

    var margin = function (load, stall) {
      return Math.abs(load) < 0.001 ? '∞' : (stall / Math.abs(load)).toFixed(2) + '×';
    };

    report.replaceChildren();
    report.appendChild(
      document.createTextNode(
        'Shoulder ' + Math.abs(shoulderT).toFixed(2) + ' kg·cm (' + margin(shoulderT, limits.shoulderTorqueKgCm) +
        ' of ' + limits.shoulderTorqueKgCm + ') · Elbow ' + Math.abs(elbowT).toFixed(2) + ' kg·cm (' +
        margin(elbowT, limits.elbowTorqueKgCm) + ') · Wrist ' + Math.abs(handT).toFixed(2) + ' kg·cm (' +
        margin(handT, limits.wristTorqueKgCm) + ')'
      )
    );
    report.appendChild(el('br'));
    report.appendChild(
      document.createTextNode(
        'Reach ' + reachMm.toFixed(0) + ' / ' + limits.maxReachMm + ' mm · Payload ' + g + ' / ' + limits.maxPayloadG + ' g · '
      )
    );

    var warnings = [];
    if (!torqueOk) warnings.push('Below 2× torque margin');
    if (!reachOk) warnings.push('Exceeds ' + state.activeTier + ' ' + limits.maxReachMm + ' mm reach');
    if (!payloadOk) warnings.push('Exceeds ' + state.activeTier + ' ' + limits.maxPayloadG + ' g payload');
    if (!travelOk) warnings.push('Joint limit [20..160°]');

    if (warnings.length === 0) {
      report.appendChild(el('strong', { className: 'ok', textContent: 'PASS · ≥2× static margin & inside tier limits' }));
    } else {
      report.appendChild(el('strong', { className: 'warning', textContent: 'WARN · ' + warnings.join(' · ') }));
    }

    var cmdStr = 'J,' + angles.map(function (a) { return Math.round(a); }).join(',');
    var copyBtn = el('button', {
      type: 'button',
      textContent: 'Copy command',
      onClick: function () {
        copyCommand(cmdStr, copyBtn);
      }
    });
    report.appendChild(
      el('div', { className: 'actions', style: 'margin-top:8px;' }, [
        el('code', { textContent: cmdStr }),
        copyBtn
      ])
    );
  }

  function renderSimStewart() {
    var pose = state.simPose.hex6p;
    var dx = pose[0], dy = pose[1], dz = pose[2], rollDeg = pose[3], pitchDeg = pose[4], yawDeg = pose[5];
    var r = rollDeg * RAD, p = pitchDeg * RAD, y = yawDeg * RAD;
    var tierObj = getActiveTierObj('hex6p');
    var limits = (tierObj && tierObj.simLimits) || {
      maxRollDeg: 25,
      maxPitchDeg: 25,
      maxYawDeg: 35,
      maxSurgeMm: 55,
      maxHeaveMm: 45,
      servoTorqueKgCm: 18.0,
      servoClass: '6x Matched DS3218MG',
      hasImu: true
    };

    var sr = Math.sin(r), cr = Math.cos(r);
    var sp = Math.sin(p), cp = Math.cos(p);
    var sy = Math.sin(y), cy = Math.cos(y);

    function rotateAnchor(ax, ay) {
      var qx = cp * ax + sp * sr * ay;
      var qy = cr * ay;
      return [
        dx + cy * qx - sy * qy,
        dy + sy * qx + cy * qy,
        145 + dz - sp * ax + cp * sr * ay
      ];
    }

    var zoom = Math.min(1, 230 / (145 + dz + 98 + Math.max(0, -dx - dy) * 0.48));
    var project = function (pt) {
      return [330 + zoom * 1.18 * (pt[0] - pt[1]), 248 + zoom * (0.46 * (pt[0] + pt[1]) - pt[2])];
    };

    var basePts = [];
    var topPts = [];
    var legs = [];
    for (var i = 0; i < 6; i += 1) {
      var sign = i % 2 ? 1 : -1;
      var a = (60 * i - 18 * sign) * RAD;
      var b = (60 * i + 18 * sign) * RAD;
      var B = [125 * Math.cos(a), 125 * Math.sin(a), 0];
      var P = rotateAnchor(90 * Math.cos(b), 90 * Math.sin(b));

      var lx = P[0] - B[0];
      var ly = P[1] - B[1];
      var lz = P[2];
      var length = Math.hypot(lx, ly, lz);

      var beta = a + sign * Math.PI * 0.5;
      var L = lx * lx + ly * ly + lz * lz - (155 * 155 - 25 * 25);
      var M = 50 * lz;
      var N = 50 * (Math.cos(beta) * lx + Math.sin(beta) * ly);
      var hypotMN = Math.hypot(M, N);

      var reachable = hypotMN >= 1e-4 && Math.abs(L) <= hypotMN;
      var alpha = reachable ? Math.asin(Math.max(-1, Math.min(1, L / hypotMN))) - Math.atan2(N, M) : 0;
      var servoDeg = 90 + sign * (alpha * DEG);
      var ok = reachable && servoDeg >= 25 && servoDeg <= 155;

      var hornWorld = [
        B[0] + 25 * Math.cos(alpha) * Math.cos(beta),
        B[1] + 25 * Math.cos(alpha) * Math.sin(beta),
        25 * Math.sin(alpha)
      ];
      basePts.push(project(B));
      topPts.push(project(P));
      legs.push({
        length: length,
        alphaDeg: alpha * DEG,
        servoDeg: servoDeg,
        ok: ok,
        horn: project(hornWorld)
      });
    }

    cPath(basePts, COLORS.grey, 2, '#1f3042');
    legs.forEach(function (leg, idx) {
      var col = leg.ok ? COLORS.cyan : COLORS.red;
      if (leg.ok) {
        cLink(basePts[idx], leg.horn, COLORS.amber, 7);
        cLink(leg.horn, topPts[idx], col, 6);
        cJoint(leg.horn, col, 5);
      } else {
        cPath([basePts[idx], topPts[idx]], COLORS.red, 3, '', [5, 5]);
      }
      cJoint(basePts[idx], col, 8);
      cLabel('L' + (idx + 1), basePts[idx][0] - 10, basePts[idx][1] + 24, col);
    });
    cPath(topPts, COLORS.cyan, 2, '#174c60d9');
    topPts.forEach(function (pt) { cJoint(pt, COLORS.cyan, 6); });

    var envelopeOk =
      Math.abs(dx) <= limits.maxSurgeMm &&
      Math.abs(dy) <= limits.maxSurgeMm &&
      Math.abs(dz) <= limits.maxHeaveMm &&
      Math.abs(rollDeg) <= limits.maxRollDeg &&
      Math.abs(pitchDeg) <= limits.maxPitchDeg &&
      Math.abs(yawDeg) <= limits.maxYawDeg;

    var allReachable = legs.every(function (l) { return l.ok; });
    var report = $('simReport');
    report.replaceChildren();

    var legLine = legs
      .map(function (l, idx) {
        return 'L' + (idx + 1) + ' ' + l.length.toFixed(1) + 'mm (α ' + l.alphaDeg.toFixed(0) + '° / srv ' + l.servoDeg.toFixed(0) + '°)';
      })
      .join(' · ');

    report.appendChild(document.createTextNode(legLine));
    report.appendChild(el('br'));

    if (allReachable && envelopeOk) {
      report.appendChild(
        el('strong', {
          className: 'ok',
          textContent: 'PASS · All 6 legs reachable & inside ' + state.activeTier.toUpperCase() + ' tier (±' + limits.maxRollDeg + '° tilt)'
        })
      );
    } else if (!allReachable) {
      report.appendChild(
        el('strong', {
          className: 'warning',
          textContent: 'ERR,reach · Horn-plane or [25..155°] soft limit exceeded — reduce tilt/heave'
        })
      );
    } else {
      report.appendChild(
        el('strong', {
          className: 'warning',
          textContent: 'ENVELOPE WARN · IK solves, but exceeds ' + state.activeTier.toUpperCase() + ' tier spec (±' + limits.maxRollDeg + '° / ±' + limits.maxSurgeMm + 'mm)'
        })
      );
    }

    var cmdStr = 'P,' + [dx, dy, dz, rollDeg, pitchDeg, yawDeg].map(function (n) { return Number(n).toFixed(0); }).join(',');
    var copyBtn = el('button', {
      type: 'button',
      textContent: 'Copy command',
      onClick: function () {
        copyCommand(cmdStr, copyBtn);
      }
    });
    report.appendChild(
      el('div', { className: 'actions', style: 'margin-top:8px;' }, [
        el('code', { textContent: cmdStr }),
        copyBtn
      ])
    );
  }

  function drawSimulator() {
    cGrid();
    if (state.activeBuild === 'ar6s') renderSimArm();
    else renderSimStewart();
  }

  function renderSimulatorControls() {
    var buildId = state.activeBuild;
    var consoleEl = $('simConsole');
    if (consoleEl) {
      consoleEl.className = 'panel sim-console ' + (buildId === 'ar6s' ? 'm0' : 'm1');
    }

    all('[data-sim-build]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-sim-build') === buildId));
    });
    all('[data-sim-tier]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-sim-tier') === state.activeTier));
    });

    var tierObj = getActiveTierObj(buildId);
    var limits = (tierObj && tierObj.simLimits) || {};

    $('simViewTitle').textContent = buildId === 'ar6s'
      ? 'AR-6S / ELEVATION & BASE YAW'
      : 'HEX-6P / 3D ISOMETRIC STEWART';
    $('simTierTag').textContent =
      state.activeTier.toUpperCase() + ' · ' + (limits.servoClass || 'Tier Spec');

    var card = $('simTierCard');
    if (card) {
      card.replaceChildren();
      if (buildId === 'ar6s') {
        card.appendChild(el('strong', { textContent: state.activeTier.toUpperCase() + ' · ' + (tierObj ? tierObj.label : '') }));
        card.appendChild(
          document.createTextNode(
            'Cap: ' + limits.maxReachMm + ' mm reach · ' + limits.maxPayloadG + ' g payload · Shoulder ' +
            limits.shoulderTorqueKgCm + ' kg·cm · Elbow ' + limits.elbowTorqueKgCm + ' kg·cm'
          )
        );
      } else {
        card.appendChild(el('strong', { textContent: state.activeTier.toUpperCase() + ' · ' + (tierObj ? tierObj.label : '') }));
        card.appendChild(
          document.createTextNode(
            'Envelope: ±' + limits.maxRollDeg + '° tilt · ±' + limits.maxYawDeg + '° yaw · ±' +
            limits.maxSurgeMm + ' mm surge · ±' + limits.maxHeaveMm + ' mm heave' +
            (limits.hasImu ? ' · BNO085 IMU' : ' · No IMU')
          )
        );
      }
    }

    var defs = buildId === 'ar6s' ? AR6S_SLIDER_DEFS : HEX6P_SLIDER_DEFS;
    var values = state.simPose[buildId];
    var slidersEl = $('simSliders');
    slidersEl.replaceChildren();

    defs.forEach(function (def, idx) {
      var val = values[idx];
      var outEl = el('output', { id: 'simOut-' + idx, textContent: val + ' ' + def.unit });
      var inp = el('input', {
        type: 'range',
        min: String(def.min),
        max: String(def.max),
        step: String(def.step),
        value: String(val),
        'aria-label': def.label,
        onInput: function (ev) {
          stopWave();
          var nextVal = Number(ev.target.value);
          state.simPose[buildId][idx] = nextVal;
          outEl.textContent = nextVal + ' ' + def.unit;
          drawSimulator();
        }
      });
      var label = el('label', null, [
        el('span', { className: 'row' }, [el('span', { textContent: def.label }), outEl]),
        inp
      ]);
      slidersEl.appendChild(label);
    });

    var presetsEl = $('simPresets');
    presetsEl.replaceChildren();
    if (buildId === 'hex6p') {
      var presets = [
        {
          id: 'neutral',
          label: 'Neutral',
          action: function () {
            stopWave();
            state.simPose.hex6p = [0, 0, 0, 0, 0, 0];
            renderSimulatorControls();
            drawSimulator();
          }
        },
        {
          id: 'tilt',
          label: 'Roll/Pitch Tilt',
          action: function () {
            stopWave();
            var cap = Math.min(14, limits.maxRollDeg || 18);
            state.simPose.hex6p = [0, 0, 0, cap, -Math.round(cap * 0.8), 0];
            renderSimulatorControls();
            drawSimulator();
          }
        },
        {
          id: 'wave',
          label: 'Heave Wave',
          action: function () {
            if (state.waveActive) {
              stopWave();
              return;
            }
            state.waveActive = true;
            var btn = $('presetWaveBtn');
            if (btn) btn.setAttribute('aria-pressed', 'true');
            var startTs = performance.now();
            function stepWave(now) {
              if (!state.waveActive || state.activeBuild !== 'hex6p') {
                stopWave();
                return;
              }
              var t = (now - startTs) * 0.0022;
              var maxHeave = Math.min(28, limits.maxHeaveMm || 30);
              var maxTilt = Math.min(10, limits.maxRollDeg || 15);
              state.simPose.hex6p[0] = Math.round(Math.sin(t * 0.7) * 12);
              state.simPose.hex6p[1] = Math.round(Math.cos(t * 0.7) * 12);
              state.simPose.hex6p[2] = Math.round(Math.sin(t) * maxHeave);
              state.simPose.hex6p[3] = Math.round(Math.sin(t * 1.1) * maxTilt);
              state.simPose.hex6p[4] = Math.round(Math.cos(t * 1.1) * maxTilt);
              state.simPose.hex6p[5] = 0;

              var rangeInputs = all('#simSliders input[type="range"]');
              HEX6P_SLIDER_DEFS.forEach(function (d, k) {
                if (rangeInputs[k]) rangeInputs[k].value = String(state.simPose.hex6p[k]);
                var o = $('simOut-' + k);
                if (o) o.textContent = state.simPose.hex6p[k] + ' ' + d.unit;
              });
              drawSimulator();
              state.waveRaf = root.requestAnimationFrame(stepWave);
            }
            state.waveRaf = root.requestAnimationFrame(stepWave);
          }
        },
        {
          id: 'extreme',
          label: 'Extreme Reach Test',
          action: function () {
            stopWave();
            state.simPose.hex6p = [52, 0, 44, 28, -24, 34];
            renderSimulatorControls();
            drawSimulator();
          }
        }
      ];

      presets.forEach(function (pr) {
        var btn = el('button', {
          type: 'button',
          id: pr.id === 'wave' ? 'presetWaveBtn' : null,
          'aria-pressed': pr.id === 'wave' ? String(state.waveActive) : null,
          textContent: pr.label,
          onClick: pr.action
        });
        presetsEl.appendChild(btn);
      });
    } else {
      var armPresets = [
        {
          label: 'Safe Tier Pose',
          pose: (AR6S_DEFAULT_POSES[state.activeTier] || AR6S_DEFAULT_POSES.medium).slice()
        },
        {
          label: '350mm / 100g Test',
          pose: [350, 0, 0, 0, 75, 100]
        },
        {
          label: 'Hover (0, 160)',
          pose: [160, -48, 0, -60, 90, 50]
        }
      ];
      armPresets.forEach(function (ap) {
        presetsEl.appendChild(
          el('button', {
            type: 'button',
            textContent: ap.label,
            onClick: function () {
              state.simPose.ar6s = ap.pose.slice();
              renderSimulatorControls();
              drawSimulator();
            }
          })
        );
      });
    }

    $('simLimitsNote').textContent =
      buildId === 'ar6s'
        ? 'Geometry: 88 mm shoulder above desk, 130 mm upper arm, 120 mm forearm, 100 mm hand. Low tier requires derating reach/payload (280 mm / 50 g) because 350 mm / 100 g creates 10.17 kg·cm load vs 9.4 kg·cm MG996R stall.'
        : 'Closed-form rotary Stewart IK matching stewart_controller.ino: R_base=125 mm, R_top=90 mm, H_home=145 mm, Horn=25 mm, Rod=155 mm, soft limits [25..155°].';
  }

  // ===========================================================================
  // SECTION 3: 3D PRINT & CAD PACK
  // ===========================================================================
  function renderCadSection() {
    var buildId = state.cadBuild;
    var manifest = state.manifests[buildId];
    all('[data-cad-build]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-cad-build') === buildId));
    });
    all('#cadPrintSourceTabs [data-print-source]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-print-source') === state.printSource));
    });

    if (!manifest || !Array.isArray(manifest.parts)) return;
    var parts = manifest.parts;
    if (!parts.some(function (p) { return p.id === state.cadSelectedPartId; })) {
      state.cadSelectedPartId = parts[0] ? parts[0].id : null;
    }

    var listEl = $('cadPartsList');
    listEl.replaceChildren();
    listEl.style.setProperty('--tone', buildId === 'ar6s' ? COLORS.amber : COLORS.cyan);

    parts.forEach(function (part, idx) {
      var isActive = part.id === state.cadSelectedPartId;
      var bbox = part.bboxMm || [0, 0, 0];
      var row = el(
        'div',
        {
          className: 'cad-part-row' + (isActive ? ' active' : ''),
          role: 'button',
          tabIndex: '0',
          'aria-pressed': String(isActive),
          onClick: function () {
            state.cadSelectedPartId = part.id;
            renderCadSection();
          },
          onKeydown: function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              state.cadSelectedPartId = part.id;
              renderCadSection();
            }
          }
        },
        [
          el('div', { className: 'cad-part-main' }, [
            el('div', { className: 'cad-part-title' }, [
              el('span', { textContent: (idx + 1) + '. ' + part.name }),
              el('span', { className: 'qty-pill', textContent: '×' + part.printQty })
            ]),
            el('div', {
              className: 'cad-part-meta',
              textContent:
                bbox[0].toFixed(0) + '×' + bbox[1].toFixed(0) + '×' + bbox[2].toFixed(0) + ' mm · ' +
                Number(part.massTotalG).toFixed(1) + ' g · ' + fmtMinutes(part.printMinutesTotal) +
                (part.manifold ? ' · 2-manifold ✓' : '')
            })
          ]),
          el('a', {
            className: 'cad-dl-btn',
            href: part.file,
            download: part.id + '.stl',
            textContent: '↓ STL',
            onClick: function (ev) {
              ev.stopPropagation();
            }
          })
        ]
      );
      listEl.appendChild(row);
    });

    var activePart = parts.find(function (p) { return p.id === state.cadSelectedPartId; }) || parts[0];
    if (state.viewer3d && activePart) {
      state.viewer3d.loadPart(activePart, buildId);
    }

    // Bottom summary bar
    var totals = manifest.totals || {};
    var bed = manifest.bedMinMm || [220, 220];
    var bedNote = buildId === 'hex6p'
      ? bed[0] + '×' + bed[1] + ' mm diagonal (280×280 flat)'
      : bed[0] + '×' + bed[1] + ' mm';

    var rateObj = (state.buildsData.printRates || {})[state.printSource] || { ratePerGram: 0, label: 'OSU Club' };
    var massG = Number(totals.totalMassG || 0);
    var printUsd = massG * Number(rateObj.ratePerGram || 0);

    var statsEl = $('cadSummaryStats');
    statsEl.replaceChildren(
      el('div', null, [el('span', { textContent: 'Mass: ' }), el('strong', { textContent: massG.toFixed(1) + ' g' })]),
      el('div', null, [el('span', { textContent: 'Print Time: ' }), el('strong', { textContent: fmtMinutes(totals.totalPrintMinutes) })]),
      el('div', null, [el('span', { textContent: 'Min Bed: ' }), el('strong', { textContent: bedNote })]),
      el('div', null, [el('span', { textContent: 'Est. Filament: ' }), el('strong', { textContent: fmtUsd(printUsd) })])
    );

    var linksEl = $('cadDocLinks');
    linksEl.replaceChildren(
      el('a', { className: 'btn', href: manifest.scadFile, textContent: 'OpenSCAD Source ↗' }),
      el('a', { className: 'btn', href: manifest.assemblyGuide, textContent: 'ASSEMBLY.md ↗' }),
      el('a', { className: 'btn', href: 'cad/' + buildId + '/PRINT_MANIFEST.json', textContent: 'PRINT_MANIFEST.json ↗' })
    );
  }

  function renderReferenceRepos() {
    var grid = $('referenceReposGrid');
    if (!grid) return;
    grid.replaceChildren();
    var repos = state.buildsData.referenceRepos || [];
    repos.forEach(function (repo) {
      grid.appendChild(
        el(
          'a',
          {
            className: 'repo-card',
            href: repo.url,
            target: '_blank',
            rel: 'noopener noreferrer'
          },
          [
            el('small', { textContent: repo.author + ' · ' + repo.category }),
            el('h3', { textContent: repo.name }),
            el('p', { textContent: repo.notes })
          ]
        )
      );
    });
  }

  // ===========================================================================
  // SECTION 4: LOW / MEDIUM / HIGH COST SHEETS
  // ===========================================================================
  function getEffectivePrintGrams(buildId, tierKey) {
    var build = (state.buildsData.builds || {})[buildId];
    var cad = (build && build.cad) || {};
    if (buildId === 'hex6p' && tierKey === 'high' && cad.smallPartsMassG) {
      return {
        grams: Number(cad.smallPartsMassG),
        note: '155.4 g small parts (plates laser-cut)'
      };
    }
    return {
      grams: Number(cad.estimatedGrams || 0),
      note: Number(cad.estimatedGrams || 0).toFixed(1) + ' g full printed set'
    };
  }

  function calculateTierTotals(buildId, tierKey) {
    var build = (state.buildsData.builds || {})[buildId];
    var tier = build && build.tiers && build.tiers[tierKey];
    if (!tier) return null;

    var items = tier.items || [];
    var hardwareTotal = 0;
    var deduction = 0;

    items.forEach(function (item) {
      var lineTotal = Number(item.qty || 1) * Number(item.unitUsd || 0);
      hardwareTotal += lineTotal;
      var skippedShared = buildId === 'hex6p' && state.alreadyOwnAr6s && Boolean(item.sharedElectronic);
      var isOwned = Boolean(state.ownedMap[item.id]);
      if (skippedShared || isOwned) {
        deduction += lineTotal;
      }
    });

    var rateObj = (state.buildsData.printRates || {})[state.printSource] || { ratePerGram: 0, label: 'OSU Club' };
    var printInfo = getEffectivePrintGrams(buildId, tierKey);
    var printCost = printInfo.grams * Number(rateObj.ratePerGram || 0);
    var allInTotal = hardwareTotal + printCost;
    var remaining = Math.max(0, allInTotal - deduction);

    return {
      hardwareTotal: hardwareTotal,
      printCost: printCost,
      printGrams: printInfo.grams,
      printNote: printInfo.note,
      allInTotal: allInTotal,
      deduction: deduction,
      remaining: remaining
    };
  }

  function renderBomSection() {
    var buildId = state.activeBuild;
    var tierKey = state.activeTier;
    var build = (state.buildsData.builds || {})[buildId];
    if (!build || !build.tiers) return;

    all('[data-bom-build]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-bom-build') === buildId));
    });
    all('#bomPrintTabs [data-print-source]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-print-source') === state.printSource));
    });

    var sharedToggle = $('sharedElectronicsToggle');
    var sharedWrap = $('sharedElectronicsWrap');
    if (sharedToggle && sharedWrap) {
      sharedToggle.checked = state.alreadyOwnAr6s;
      sharedToggle.disabled = buildId !== 'hex6p';
      sharedWrap.style.opacity = buildId === 'hex6p' ? '1' : '0.55';
    }

    // 1. Render 3 Tier Comparison Cards
    var cardsEl = $('bomTierCards');
    cardsEl.replaceChildren();
    cardsEl.style.setProperty('--tone', buildId === 'ar6s' ? COLORS.amber : COLORS.cyan);

    ['low', 'medium', 'high'].forEach(function (tk) {
      var t = build.tiers[tk];
      if (!t) return;
      var totals = calculateTierTotals(buildId, tk);
      var specs = t.specs || {};
      var specList = [];
      if (specs.reach) specList.push(['Reach', specs.reach]);
      if (specs.stroke) specList.push(['Stroke', specs.stroke]);
      if (specs.payload) specList.push(['Payload', specs.payload]);
      if (specs.actuation) specList.push(['Actuation', specs.actuation]);
      if (specs.vision) specList.push(['Vision', specs.vision]);
      if (specs.power) specList.push(['Power', specs.power]);

      var cardBtn = el(
        'button',
        {
          type: 'button',
          className: 'tier-card',
          'aria-pressed': String(tk === tierKey),
          onClick: function () {
            setBuildAndTier(buildId, tk);
          }
        },
        [
          el('div', { className: 'tier-card-top' }, [
            el('strong', { textContent: tk.toUpperCase() + ' · ' + t.label }),
            el('span', { className: 'tier-badge', textContent: t.badge })
          ]),
          el('div', { className: 'tier-price', textContent: fmtUsd(totals.allInTotal) }),
          el('div', {
            className: 'tier-subprice',
            textContent:
              buildId === 'hex6p'
                ? 'Add-on w/ AR-6S electronics: ' + fmtUsd(t.addOnTotalUsd + totals.printCost) + ' · Print: ' + fmtUsd(totals.printCost)
                : 'Hardware ' + fmtUsd(totals.hardwareTotal) + ' + Print ' + fmtUsd(totals.printCost)
          }),
          el('p', { className: 'small', textContent: t.summary }),
          el(
            'ul',
            { className: 'tier-specs' },
            specList.map(function (pair) {
              return el('li', null, [
                el('strong', { textContent: pair[0] + ': ' }),
                document.createTextNode(pair[1])
              ]);
            })
          )
        ]
      );
      cardsEl.appendChild(cardBtn);
    });

    // 2. Render BOM Table
    var activeTierObj = build.tiers[tierKey];
    var tbody = $('bomTableBody');
    tbody.replaceChildren();

    (activeTierObj.items || []).forEach(function (item) {
      var lineTotal = Number(item.qty || 1) * Number(item.unitUsd || 0);
      var skippedShared = buildId === 'hex6p' && state.alreadyOwnAr6s && Boolean(item.sharedElectronic);
      var isOwned = Boolean(state.ownedMap[item.id]);

      var rowCls = '';
      if (skippedShared) rowCls += ' is-shared-skipped';
      if (isOwned) rowCls += ' is-owned';

      var partNode = item.url
        ? el('a', {
            href: item.url,
            target: '_blank',
            rel: 'noopener noreferrer',
            textContent: item.part + ' ↗'
          })
        : el('strong', { textContent: item.part });

      var checkbox = el('input', {
        type: 'checkbox',
        checked: isOwned,
        'aria-label': 'Mark ' + item.part + ' as owned or ordered',
        onChange: function (ev) {
          if (ev.target.checked) state.ownedMap[item.id] = true;
          else delete state.ownedMap[item.id];
          saveOwnedMap(state.ownedMap);
          renderBomSection();
        }
      });

      var tr = el('tr', { className: rowCls.trim() }, [
        el('td', { className: 'no-print' }, [checkbox]),
        el('td', { className: 'part-cell' }, [
          partNode,
          item.estimated ? el('span', { className: 'est-tag', textContent: '(?)' }) : null,
          item.sharedElectronic ? el('span', { className: 'shared-tag', textContent: skippedShared ? 'Reused from AR-6S' : 'Shared w/ AR-6S' }) : null,
          item.notes ? el('span', { className: 'part-notes', textContent: item.notes }) : null
        ]),
        el('td', null, [item.role]),
        el('td', { className: 'mono small' }, [item.category]),
        el('td', { className: 'num' }, [String(item.qty)]),
        el('td', { className: 'num' }, [fmtUsd(item.unitUsd) + (item.estimated ? ' (?)' : '')]),
        el('td', { className: 'num' }, [fmtUsd(lineTotal)])
      ]);
      tbody.appendChild(tr);
    });

    // 3. Render Summary Footer
    var sum = calculateTierTotals(buildId, tierKey);
    var summaryEl = $('bomSummaryFooter');
    summaryEl.replaceChildren(
      el('div', { className: 'summary-cell' }, [
        el('small', { textContent: 'Hardware Build Total' }),
        el('strong', { textContent: fmtUsd(sum.hardwareTotal) })
      ]),
      el('div', { className: 'summary-cell' }, [
        el('small', { textContent: 'Print Cost (' + sum.printNote + ')' }),
        el('strong', { textContent: fmtUsd(sum.printCost) })
      ]),
      el('div', { className: 'summary-cell accent' }, [
        el('small', { textContent: 'All-In Total' }),
        el('strong', { textContent: fmtUsd(sum.allInTotal) })
      ]),
      el('div', { className: 'summary-cell deduct' }, [
        el('small', { textContent: 'Owned / Shared Deduction' }),
        el('strong', { textContent: '−' + fmtUsd(sum.deduction) })
      ]),
      el('div', { className: 'summary-cell remaining' }, [
        el('small', { textContent: 'Remaining to Buy' }),
        el('strong', { textContent: fmtUsd(sum.remaining) })
      ])
    );

    var banner = $('printHeaderBanner');
    if (banner) {
      var rateLabel = ((state.buildsData.printRates || {})[state.printSource] || {}).label || state.printSource;
      banner.textContent =
        'HEXAPOD.INFO · ' + build.code + ' (' + activeTierObj.label + ') · Print: ' + rateLabel +
        (buildId === 'hex6p' && state.alreadyOwnAr6s ? ' · Add-On Mode (AR-6S Electronics Reused)' : '') +
        ' · Printed ' + new Date().toISOString().slice(0, 10);
    }
  }

  function csvCell(val) {
    var s = String(val === undefined || val === null ? '' : val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function exportActiveTierCsv() {
    var buildId = state.activeBuild;
    var tierKey = state.activeTier;
    var build = (state.buildsData.builds || {})[buildId];
    var tier = build && build.tiers && build.tiers[tierKey];
    if (!tier) return;

    var sum = calculateTierTotals(buildId, tierKey);
    var rows = [
      ['Build', 'Tier', 'Category', 'Part', 'Role', 'Qty', 'UnitUSD', 'LineUSD', 'Estimated', 'SharedElectronic', 'Owned', 'SkippedAsShared', 'URL', 'Notes']
    ];
    (tier.items || []).forEach(function (item) {
      var line = Number(item.qty || 1) * Number(item.unitUsd || 0);
      var skipped = buildId === 'hex6p' && state.alreadyOwnAr6s && Boolean(item.sharedElectronic);
      rows.push([
        build.code,
        tierKey,
        item.category,
        item.part,
        item.role,
        item.qty,
        Number(item.unitUsd).toFixed(2),
        line.toFixed(2),
        String(Boolean(item.estimated)),
        String(Boolean(item.sharedElectronic)),
        String(Boolean(state.ownedMap[item.id])),
        String(skipped),
        item.url || '',
        item.notes || ''
      ]);
    });
    rows.push([]);
    rows.push(['SUMMARY', 'Hardware Total', '', '', '', '', '', sum.hardwareTotal.toFixed(2)]);
    rows.push(['SUMMARY', 'Print Cost (' + state.printSource + ')', '', '', '', '', '', sum.printCost.toFixed(2)]);
    rows.push(['SUMMARY', 'All-In Total', '', '', '', '', '', sum.allInTotal.toFixed(2)]);
    rows.push(['SUMMARY', 'Owned / Shared Deduction', '', '', '', '', '', sum.deduction.toFixed(2)]);
    rows.push(['SUMMARY', 'Remaining to Buy', '', '', '', '', '', sum.remaining.toFixed(2)]);

    var csvText = rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
    var blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = buildId + '-' + tierKey + '-cost-sheet.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // ===========================================================================
  // SECTION 5: VISION PIPELINE
  // ===========================================================================
  function initVisionPipeline() {
    var btns = all('#visionFlow button');
    var explain = $('visionExplain');
    if (!btns.length || !explain) return;
    btns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        btns.forEach(function (b, j) {
          b.setAttribute('aria-pressed', String(j === idx));
        });
        explain.textContent = VISION_STAGES[idx] || '';
      });
    });
    explain.textContent = VISION_STAGES[0];
  }

  // ===========================================================================
  // SECTION 6: BUILD PROGRESS, ACCESS READINESS & TEAM EDIT STUDIO
  // ===========================================================================
  function updateHeaderBadges() {
    var data = state.progressData || {};
    var active = (data.milestones || []).find(function (m) { return m.status === 'doing'; });
    var phaseTag = $('phaseTag');
    if (phaseTag) {
      phaseTag.textContent = active ? 'PHASE 0' + active.phase + ' / 03' : 'BUILD PROGRESS';
    }
    var dot = $('draftDot');
    if (dot && root.HexapodEditor && typeof root.HexapodEditor.hasDraft === 'function') {
      dot.classList.toggle('active', root.HexapodEditor.hasDraft());
    }
  }

  function renderProgressSection() {
    var data = state.progressData || {};
    updateHeaderBadges();

    var stamp = $('progressSourceStamp');
    if (stamp) {
      stamp.textContent = state.progressSource + ' · ' + (data.updated || '—');
    }

    var activeEl = $('activeStepText');
    if (activeEl) {
      activeEl.textContent = data.activeStep || 'No active step recorded';
    }

    var selPill = $('selectedSummaryPill');
    if (selPill) {
      var bLabel = (data.selectedBuild || state.activeBuild).toUpperCase();
      var tLabel = (data.selectedTier || state.activeTier).toUpperCase();
      selPill.textContent = 'Target: ' + bLabel + ' · ' + tLabel + ' Tier';
    }

    var phasesEl = $('phasesGrid');
    if (phasesEl) {
      phasesEl.replaceChildren();
      (data.milestones || []).forEach(function (m) {
        var bar = el('progress', { max: '100', value: String(m.percent || 0), 'aria-label': m.title });
        phasesEl.appendChild(
          el('article', { className: 'phasecard ' + (m.status || 'todo') }, [
            el('small', { textContent: 'PHASE 0' + m.phase + ' / ' + String(m.status || 'todo').toUpperCase() }),
            el('h3', { textContent: m.title }),
            bar,
            el('p', { textContent: (m.percent || 0) + '% · ' + (m.note || '') })
          ])
        );
      });
    }

    var logEl = $('buildLogList');
    if (logEl) {
      logEl.replaceChildren();
      (data.log || []).forEach(function (entry) {
        var headChildren = [el('span', { textContent: entry.date || '—' })];
        if (entry.author) {
          headChildren.push(el('span', { className: 'author-pill', textContent: entry.author }));
        }
        logEl.appendChild(
          el('div', { className: 'log-entry' }, [
            el('div', { className: 'log-head' }, headChildren),
            el('div', { textContent: entry.text || '' })
          ])
        );
      });
    }

    var partsEl = $('partsTrackerList');
    if (partsEl) {
      partsEl.replaceChildren();
      (data.parts || []).forEach(function (part) {
        partsEl.appendChild(
          el('div', { className: 'parts-row' }, [
            el('strong', { textContent: part.name }),
            el('span', { textContent: part.status })
          ])
        );
      });
    }

    var accessEl = $('accessChecklistGrid');
    if (accessEl) {
      accessEl.replaceChildren();
      var checklist = data.accessChecklist && typeof data.accessChecklist === 'object' ? data.accessChecklist : {};
      ACCESS_FIELDS.forEach(function (field) {
        var isDone = Boolean(checklist[field.key]);
        accessEl.appendChild(
          el('div', { className: 'access-row' }, [
            el('span', { textContent: field.label }),
            el('span', {
              className: 'status-pill ' + (isDone ? 'done' : 'pending'),
              textContent: isDone ? 'Done' : 'Pending'
            })
          ])
        );
      });
    }
  }

  // ===========================================================================
  // GLOBAL SYNC & EVENT WIRING
  // ===========================================================================
  function setBuildAndTier(buildId, tierKey) {
    var buildChanged = buildId && buildId !== state.activeBuild;
    if (buildId === 'ar6s' || buildId === 'hex6p') {
      state.activeBuild = buildId;
    }
    if (tierKey === 'low' || tierKey === 'medium' || tierKey === 'high') {
      state.activeTier = tierKey;
    }
    if (buildChanged) {
      stopWave();
    }
    renderFlagshipCards();
    renderSimulatorControls();
    drawSimulator();
    renderBomSection();
  }

  function wireEvents() {
    // Flagship card buttons
    all('[data-action][data-build]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var action = btn.getAttribute('data-action');
        var buildId = btn.getAttribute('data-build');
        if (action === 'sim') {
          setBuildAndTier(buildId, state.activeTier);
          $('sim').scrollIntoView({ behavior: 'smooth' });
        } else if (action === 'cad') {
          state.cadBuild = buildId;
          state.cadSelectedPartId = null;
          renderCadSection();
          $('cad').scrollIntoView({ behavior: 'smooth' });
        } else if (action === 'bom') {
          setBuildAndTier(buildId, state.activeTier);
          $('bom').scrollIntoView({ behavior: 'smooth' });
        }
      });
    });

    // Simulator controls
    all('[data-sim-build]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setBuildAndTier(btn.getAttribute('data-sim-build'), state.activeTier);
      });
    });
    all('[data-sim-tier]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setBuildAndTier(state.activeBuild, btn.getAttribute('data-sim-tier'));
      });
    });
    var resetBtn = $('simResetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        stopWave();
        if (state.activeBuild === 'ar6s') {
          state.simPose.ar6s = (AR6S_DEFAULT_POSES[state.activeTier] || AR6S_DEFAULT_POSES.medium).slice();
        } else {
          state.simPose.hex6p = HEX6P_DEFAULT_POSE.slice();
        }
        renderSimulatorControls();
        drawSimulator();
      });
    }

    // CAD build switcher
    all('[data-cad-build]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.cadBuild = btn.getAttribute('data-cad-build');
        state.cadSelectedPartId = null;
        renderCadSection();
      });
    });

    // Print rate selectors (synchronized across CAD & BOM)
    all('[data-print-source]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.printSource = btn.getAttribute('data-print-source');
        renderCadSection();
        renderBomSection();
      });
    });

    // BOM build switcher
    all('[data-bom-build]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setBuildAndTier(btn.getAttribute('data-bom-build'), state.activeTier);
      });
    });

    var sharedToggle = $('sharedElectronicsToggle');
    if (sharedToggle) {
      sharedToggle.addEventListener('change', function (ev) {
        state.alreadyOwnAr6s = Boolean(ev.target.checked);
        renderBomSection();
      });
    }

    var exportBtn = $('exportCsvBtn');
    if (exportBtn) exportBtn.addEventListener('click', exportActiveTierCsv);

    var printBtn = $('printSheetBtn');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        renderBomSection();
        root.print();
      });
    }

    // Editor triggers
    var openEditor = function () {
      if (root.HexapodEditor && typeof root.HexapodEditor.open === 'function') {
        root.HexapodEditor.open();
      }
    };
    var headerEditBtn = $('openEditorBtn');
    var progressEditBtn = $('progressOpenEditorBtn');
    if (headerEditBtn) headerEditBtn.addEventListener('click', openEditor);
    if (progressEditBtn) progressEditBtn.addEventListener('click', openEditor);

    root.addEventListener('hashchange', function () {
      if (root.location && root.location.hash === '#edit') {
        openEditor();
      }
    });
  }

  function initEditor() {
    if (!root.HexapodEditor || typeof root.HexapodEditor.init !== 'function') return;
    root.HexapodEditor.init({
      getState: function () {
        return deepClone(state.liveProgress);
      },
      onStateChange: function (nextState, sourceLabel) {
        if (!nextState) return;
        state.progressData = deepClone(nextState);
        state.progressSource = sourceLabel || 'Local draft';
        renderProgressSection();
        if (
          (nextState.selectedBuild === 'ar6s' || nextState.selectedBuild === 'hex6p') &&
          (nextState.selectedTier === 'low' || nextState.selectedTier === 'medium' || nextState.selectedTier === 'high')
        ) {
          setBuildAndTier(nextState.selectedBuild, nextState.selectedTier);
        }
      },
      getRepoConfig: function () {
        return {
          owner: 'JCisIT',
          repo: 'hexapod-lab-preview',
          branch: 'main',
          path: 'progress.json'
        };
      }
    });
    updateHeaderBadges();

    if (root.location && root.location.hash === '#edit') {
      root.HexapodEditor.open();
    }
  }

  function fetchLiveJson() {
    if (!/^https?:$/.test(root.location && root.location.protocol || '') || typeof root.fetch !== 'function') {
      return;
    }

    root
      .fetch('./data/builds.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        if (!json || !json.builds) return;
        state.buildsData = json;
        renderFlagshipCards();
        renderParkedBuilds();
        renderReferenceRepos();
        renderSimulatorControls();
        drawSimulator();
        renderBomSection();
      })
      .catch(function () {});

    Promise.all([
      root.fetch('./cad/ar6s/PRINT_MANIFEST.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }),
      root.fetch('./cad/hex6p/PRINT_MANIFEST.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
    ])
      .then(function (res) {
        if (res[0]) state.manifests.ar6s = res[0];
        if (res[1]) state.manifests.hex6p = res[1];
        renderFlagshipCards();
        renderCadSection();
      })
      .catch(function () {});

    root
      .fetch('./progress.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        if (!json) return;
        state.liveProgress = json;
        var hasLocalDraft = root.HexapodEditor && typeof root.HexapodEditor.hasDraft === 'function' && root.HexapodEditor.hasDraft();
        if (!hasLocalDraft) {
          state.progressData = deepClone(json);
          state.progressSource = 'progress.json';
          renderProgressSection();
        }
      })
      .catch(function () {});
  }

  function boot() {
    var viewerMount = $('viewer3dMount');
    if (viewerMount && root.HexapodViewer3D && typeof root.HexapodViewer3D.mount === 'function') {
      state.viewer3d = root.HexapodViewer3D.mount(viewerMount, { initialBuildId: state.cadBuild });
    }

    wireEvents();
    initVisionPipeline();
    renderFlagshipCards();
    renderParkedBuilds();
    renderSimulatorControls();
    drawSimulator();
    renderCadSection();
    renderReferenceRepos();
    renderBomSection();
    renderProgressSection();
    initEditor();
    fetchLiveJson();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
