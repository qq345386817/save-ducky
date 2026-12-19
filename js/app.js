/* Save Ducky — Interactive Tank Demo, 6-World Showcase, Pond Widget & Scroll Choreography */
(function () {
  "use strict";

  document.documentElement.classList.add("js-ready");

  var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Morphing Pill Header, ScrollSpy & Scroll-Progress Ring ---------- */
  var header = document.querySelector(".site-header");
  var fab = document.getElementById("scroll-top-fab");
  var ring = fab ? fab.querySelector("circle.progress") : null;
  var navAnchors = Array.prototype.slice.call(document.querySelectorAll(".nav-links a[href^='#']"));
  var spySections = navAnchors
    .map(function (a) {
      var target = document.querySelector(a.getAttribute("href"));
      return target ? { a: a, el: target } : null;
    })
    .filter(Boolean);

  var ringLen = 119.38;
  var scrollTick = false;

  function updateScrollUI() {
    scrollTick = false;
    var y = window.scrollY || window.pageYOffset || 0;
    if (header) {
      header.classList.toggle("is-scrolled", y > 36);
    }
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var pct = Math.max(0, Math.min(1, y / docH));
    if (fab) {
      fab.classList.toggle("is-visible", y > 420);
      if (ring) {
        ring.style.strokeDashoffset = (ringLen * (1 - pct)).toFixed(2);
      }
    }
    if (spySections.length) {
      var active = null;
      var marker = y + Math.min(260, window.innerHeight * 0.34);
      for (var i = 0; i < spySections.length; i++) {
        var top = spySections[i].el.getBoundingClientRect().top + y;
        if (top <= marker) active = spySections[i];
      }
      spySections.forEach(function (item) {
        item.a.classList.toggle("is-active", item === active);
      });
    }
  }

  window.addEventListener("scroll", function () {
    if (!scrollTick) {
      scrollTick = true;
      window.requestAnimationFrame(updateScrollUI);
    }
  }, { passive: true });
  updateScrollUI();

  if (fab) {
    fab.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
    });
  }

  /* ---------- 2. Scroll Reveal Choreography ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window && !prefersReduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- 3. Live Playable Water Tank Puzzle inside Hero iPhone ---------- */
  var tankCanvas = document.getElementById("tank-canvas");
  if (tankCanvas && tankCanvas.getContext) {
    var ctx = tankCanvas.getContext("2d");
    var prefix = tankCanvas.getAttribute("data-prefix") || "";
    var i18nEl = document.getElementById("sd-demo-data");
    var L = {};
    try { L = i18nEl ? JSON.parse(i18nEl.textContent) : {}; } catch (e) { L = {}; }

    var PUZZLES = [
      {
        id: 0,
        name: L.p1Name || "Turn & Float",
        hint: L.p1Hint || "Tip: Rotate right once, then drain one level of water.",
        duck: [0, 2],
        exit: [3, 2],
        rocks: [[2, 1], [2, 3], [1, 0]],
        water: 3
      },
      {
        id: 1,
        name: L.p2Name || "Around the Reef",
        hint: L.p2Hint || "Tip: Drain to slip under the barrier, rotate twice, then float across.",
        duck: [1, 1],
        exit: [3, 3],
        rocks: [[1, 2], [2, 2], [3, 1]],
        water: 2
      }
    ];

    var duckImg = new Image();
    duckImg.src = prefix + "images/ducks/duck-float.png";

    var state = {
      puzzleIdx: 0,
      duck: [0, 2],
      exit: [3, 2],
      rocks: [],
      water: 3,
      angleDeg: 0,
      moves: 0,
      won: false,
      history: [],
      interacted: false,
      // visual animation targets
      visDuckX: 0,
      visDuckY: 2,
      visWater: 3,
      rotAnimAngle: 0,
      rotAnimTarget: 0,
      rotAnimStart: 0,
      rotAnimFrom: 0,
      rotAnimating: false,
      splashAmp: 0,
      wavePhase: 0
    };

    var elLevelName = document.getElementById("demo-level-name");
    var elWaterReadout = document.getElementById("demo-water-readout");
    var elAngleReadout = document.getElementById("demo-angle-readout");
    var elSlider = document.getElementById("demo-water-slider");
    var elBtnDrain = document.getElementById("demo-drain");
    var elBtnFill = document.getElementById("demo-fill");
    var elBtnUndo = document.getElementById("demo-undo");
    var elBtnLeft = document.getElementById("demo-rot-left");
    var elBtnRight = document.getElementById("demo-rot-right");
    var elBtnToggle = document.getElementById("demo-toggle-puzzle");
    var elBtnRestart = document.getElementById("demo-restart");
    var elInvite = document.getElementById("demo-invite");
    var elWinOverlay = document.getElementById("tank-win-overlay");
    var elWinTitle = document.getElementById("tank-win-title");
    var elWinSub = document.getElementById("tank-win-sub");
    var elWinNext = document.getElementById("tank-win-next");
    var elTryBadge = document.getElementById("try-status-badge");
    var elTryCopy = document.getElementById("try-status-copy");
    var elPuzzleBtns = Array.prototype.slice.call(document.querySelectorAll("[data-demo-puzzle]"));
    var elTrySteps = Array.prototype.slice.call(document.querySelectorAll(".try-step"));

    function cloneState() {
      return {
        duck: state.duck.slice(),
        exit: state.exit.slice(),
        rocks: state.rocks.map(function (r) { return r.slice(); }),
        water: state.water,
        angleDeg: state.angleDeg,
        moves: state.moves
      };
    }

    function hasRock(x, y, rocks) {
      for (var i = 0; i < rocks.length; i++) {
        if (rocks[i][0] === x && rocks[i][1] === y) return true;
      }
      return false;
    }

    function settleDuck(d, rocks, ex, water) {
      var x = d[0], y = d[1];
      var target = water - 1;
      var step = target > y ? 1 : -1;
      if (x === ex[0] && y === ex[1]) return { duck: [x, y], won: true };
      while (y !== target) {
        var ny = y + step;
        if (hasRock(x, ny, rocks)) break;
        y = ny;
        if (x === ex[0] && y === ex[1]) return { duck: [x, y], won: true };
      }
      return { duck: [x, y], won: (x === ex[0] && y === ex[1]) };
    }

    function rotCW(p) { return [p[1], 4 - p[0]]; }
    function rotCCW(p) { return [4 - p[1], p[0]]; }

    function loadPuzzle(idx) {
      var p = PUZZLES[idx] || PUZZLES[0];
      state.puzzleIdx = idx;
      state.duck = p.duck.slice();
      state.exit = p.exit.slice();
      state.rocks = p.rocks.map(function (r) { return r.slice(); });
      state.water = p.water;
      state.angleDeg = 0;
      state.moves = 0;
      state.won = false;
      state.history = [];
      state.visDuckX = state.duck[0];
      state.visDuckY = state.duck[1];
      state.visWater = state.water;
      state.rotAnimAngle = 0;
      state.rotAnimating = false;
      state.splashAmp = 4;
      syncUI();
    }

    function markInteracted(stepIdx) {
      if (!state.interacted) {
        state.interacted = true;
        if (elInvite) elInvite.classList.add("is-hidden");
      }
      elTrySteps.forEach(function (el, idx) {
        el.classList.toggle("is-highlighted", idx === stepIdx);
      });
    }

    function syncUI() {
      var p = PUZZLES[state.puzzleIdx];
      if (elLevelName) elLevelName.textContent = p.name;
      if (elWaterReadout) elWaterReadout.textContent = state.water + " / 5";
      if (elSlider) elSlider.value = String(state.water);
      if (elAngleReadout) elAngleReadout.textContent = (((state.angleDeg % 360) + 360) % 360) + "°";
      if (elBtnUndo) elBtnUndo.disabled = state.history.length === 0 || state.won;
      if (elBtnDrain) elBtnDrain.disabled = state.water <= 1 || state.won || state.rotAnimating;
      if (elBtnFill) elBtnFill.disabled = state.water >= 5 || state.won || state.rotAnimating;
      if (elBtnLeft) elBtnLeft.disabled = state.won || state.rotAnimating;
      if (elBtnRight) elBtnRight.disabled = state.won || state.rotAnimating;
      if (elBtnToggle) elBtnToggle.textContent = "#" + (state.puzzleIdx + 1);

      elPuzzleBtns.forEach(function (btn) {
        var idx = Number(btn.getAttribute("data-demo-puzzle"));
        btn.classList.toggle("active", idx === state.puzzleIdx);
      });

      if (elWinOverlay) {
        elWinOverlay.classList.toggle("is-visible", state.won);
        if (state.won) {
          if (elWinTitle) elWinTitle.textContent = L.rescued || "Ducky Rescued!";
          if (elWinSub) {
            elWinSub.textContent = (L.movesFmt || "Solved in {n} moves").replace("{n}", String(state.moves));
          }
          if (elWinNext) {
            elWinNext.textContent = state.puzzleIdx === 0 ? (L.nextDemo || "Try Puzzle 2 →") : (L.playAgain || "Play Again");
          }
        }
      }

      if (elTryBadge) {
        elTryBadge.classList.toggle("is-won", state.won);
        if (state.won) {
          elTryBadge.textContent = (L.solvedBadge || "Solved · {n} moves").replace("{n}", String(state.moves));
        } else {
          elTryBadge.textContent = (L.movesBadge || "Moves: {n}").replace("{n}", String(state.moves));
        }
      }
      if (elTryCopy) {
        elTryCopy.textContent = state.won ? (L.wonCopy || "Nice! That's the exact feel of Water World—five more worlds await in the app.") : p.hint;
      }
    }

    function setWater(nextWater) {
      nextWater = Math.max(1, Math.min(5, nextWater));
      if (state.won || state.rotAnimating || nextWater === state.water) return;
      markInteracted(0);
      state.history.push(cloneState());
      state.water = nextWater;
      state.moves += 1;
      state.splashAmp = 8;
      var res = settleDuck(state.duck, state.rocks, state.exit, state.water);
      state.duck = res.duck;
      state.won = res.won;
      syncUI();
    }

    function rotateTank(dir) {
      if (state.won || state.rotAnimating) return;
      markInteracted(1);
      state.history.push(cloneState());
      state.moves += 1;
      state.angleDeg += dir * 90;
      state.splashAmp = 10;

      var fn = dir > 0 ? rotCW : rotCCW;
      if (prefersReduced) {
        state.duck = fn(state.duck);
        state.exit = fn(state.exit);
        state.rocks = state.rocks.map(fn);
        var resImmediate = settleDuck(state.duck, state.rocks, state.exit, state.water);
        state.duck = resImmediate.duck;
        state.won = resImmediate.won;
        state.visDuckX = state.duck[0];
        state.visDuckY = state.duck[1];
        syncUI();
        return;
      }

      state.rotAnimating = true;
      state.rotAnimFrom = 0;
      state.rotAnimTarget = dir * (Math.PI / 2);
      state.rotAnimStart = performance.now();
      state.pendingRotDir = dir;
      syncUI();
    }

    function finishRotation() {
      var fn = state.pendingRotDir > 0 ? rotCW : rotCCW;
      state.duck = fn(state.duck);
      state.exit = fn(state.exit);
      state.rocks = state.rocks.map(fn);
      // Set visual duck to rotated spot BEFORE settling vertically so it slides smoothly down/up!
      state.visDuckX = state.duck[0];
      state.visDuckY = state.duck[1];
      var res = settleDuck(state.duck, state.rocks, state.exit, state.water);
      state.duck = res.duck;
      state.won = res.won;
      state.rotAnimAngle = 0;
      state.rotAnimating = false;
      state.splashAmp = 9;
      syncUI();
    }

    function undoMove() {
      if (state.rotAnimating || state.history.length === 0) return;
      markInteracted(2);
      var prev = state.history.pop();
      state.duck = prev.duck;
      state.exit = prev.exit;
      state.rocks = prev.rocks;
      state.water = prev.water;
      state.angleDeg = prev.angleDeg;
      state.moves = prev.moves;
      state.won = false;
      state.splashAmp = 5;
      syncUI();
    }

    if (elBtnDrain) elBtnDrain.addEventListener("click", function () { setWater(state.water - 1); });
    if (elBtnFill) elBtnFill.addEventListener("click", function () { setWater(state.water + 1); });
    if (elSlider) elSlider.addEventListener("input", function () { setWater(Number(elSlider.value)); });
    if (elBtnLeft) elBtnLeft.addEventListener("click", function () { rotateTank(-1); });
    if (elBtnRight) elBtnRight.addEventListener("click", function () { rotateTank(1); });
    if (elBtnUndo) elBtnUndo.addEventListener("click", undoMove);
    if (elBtnToggle) elBtnToggle.addEventListener("click", function () { loadPuzzle(state.puzzleIdx === 0 ? 1 : 0); });
    if (elBtnRestart) elBtnRestart.addEventListener("click", function () { loadPuzzle(state.puzzleIdx); });
    if (elWinNext) {
      elWinNext.addEventListener("click", function () {
        loadPuzzle(state.puzzleIdx === 0 ? 1 : 0);
      });
    }
    elPuzzleBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        loadPuzzle(Number(btn.getAttribute("data-demo-puzzle")) || 0);
      });
    });

    // Clicking the tank rotates right for effortless discovery
    tankCanvas.addEventListener("click", function () {
      if (!state.won && !state.rotAnimating) rotateTank(1);
    });

    function roundRectPath(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    function drawTank(now) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = tankCanvas.getBoundingClientRect();
      var size = Math.max(200, Math.round(rect.width));
      if (tankCanvas.width !== size * dpr || tankCanvas.height !== size * dpr) {
        tankCanvas.width = size * dpr;
        tankCanvas.height = size * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      // Update rotation spring
      if (state.rotAnimating) {
        var elapsed = (now - state.rotAnimStart) / 340;
        if (elapsed >= 1) {
          finishRotation();
        } else {
          var ease = 1 - Math.pow(1 - elapsed, 3);
          state.rotAnimAngle = state.rotAnimFrom + (state.rotAnimTarget - state.rotAnimFrom) * ease;
        }
      }

      // Smoothly interpolate duck & water height
      state.visDuckX += (state.duck[0] - state.visDuckX) * 0.22;
      state.visDuckY += (state.duck[1] - state.visDuckY) * 0.22;
      state.visWater += (state.water - state.visWater) * 0.18;
      state.splashAmp *= 0.94;
      state.wavePhase += prefersReduced ? 0 : 0.055;

      var pad = size * 0.04;
      var boardSize = size - pad * 2;
      var cell = boardSize / 5;

      // Background subtle tank tint
      ctx.fillStyle = "#f9fdfe";
      ctx.fillRect(0, 0, size, size);

      // Subtle 5x5 grid lines (rotates with tank)
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(state.rotAnimAngle);
      ctx.translate(-size / 2, -size / 2);

      ctx.strokeStyle = "rgba(14, 116, 144, 0.08)";
      ctx.lineWidth = 1;
      for (var g = 1; g < 5; g++) {
        var pos = pad + g * cell;
        ctx.beginPath(); ctx.moveTo(pos, pad); ctx.lineTo(pos, size - pad); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad, pos); ctx.lineTo(size - pad, pos); ctx.stroke();
      }
      ctx.restore();

      // Horizontal water volume (always horizontal with gravity!)
      var waterH = (state.visWater / 5) * boardSize;
      var waterTop = size - pad - waterH;
      var grad = ctx.createLinearGradient(0, waterTop, 0, size);
      grad.addColorStop(0, "rgba(56, 198, 221, 0.72)");
      grad.addColorStop(0.55, "rgba(24, 152, 184, 0.80)");
      grad.addColorStop(1, "rgba(13, 108, 138, 0.90)");

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, size);
      ctx.lineTo(0, waterTop);
      var amp = 2.4 + state.splashAmp;
      for (var wx = 0; wx <= size; wx += 8) {
        var wy = waterTop + Math.sin(wx * 0.045 + state.wavePhase) * amp;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(size, size);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Bright surface crest highlight
      ctx.beginPath();
      for (var sx = 0; sx <= size; sx += 8) {
        var sy = waterTop + Math.sin(sx * 0.045 + state.wavePhase) * amp;
        if (sx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      // Draw rotated contents (Rocks + Exit + Upright Ducky)
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(state.rotAnimAngle);
      ctx.translate(-size / 2, -size / 2);

      function cellCenter(cx, cy) {
        return {
          x: pad + (cx + 0.5) * cell,
          y: size - pad - (cy + 0.5) * cell
        };
      }

      // Rocks (sculpted rounded stone blocks matching real game!)
      for (var r = 0; r < state.rocks.length; r++) {
        var rc = cellCenter(state.rocks[r][0], state.rocks[r][1]);
        var rw = cell * 0.82;
        var rx = rc.x - rw / 2;
        var ry = rc.y - rw / 2;
        ctx.save();
        roundRectPath(ctx, rx, ry + 3, rw, rw, 11);
        ctx.fillStyle = "rgba(11, 45, 58, 0.16)";
        ctx.fill();
        roundRectPath(ctx, rx, ry, rw, rw, 11);
        var rg = ctx.createLinearGradient(rx, ry, rx + rw, ry + rw);
        rg.addColorStop(0, "#d7e2e8");
        rg.addColorStop(1, "#9db1bd");
        ctx.fillStyle = rg;
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Subtle stone speckles
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath(); ctx.arc(rx + rw * 0.3, ry + rw * 0.32, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(rx + rw * 0.66, ry + rw * 0.42, 2.0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Green Exit Goal Badge
      var ec = cellCenter(state.exit[0], state.exit[1]);
      var pulse = 1 + Math.sin(state.wavePhase * 0.9) * 0.06;
      ctx.save();
      ctx.translate(ec.x, ec.y);
      ctx.rotate(-state.rotAnimAngle);
      ctx.beginPath();
      ctx.arc(0, 0, cell * 0.37 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(22, 163, 74, 0.30)";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, cell * 0.30, 0, Math.PI * 2);
      ctx.fillStyle = "#16a34a";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-cell * 0.11, 0);
      ctx.lineTo(-cell * 0.02, cell * 0.09);
      ctx.lineTo(cell * 0.13, -cell * 0.09);
      ctx.stroke();
      ctx.restore();

      // Classic 3D Rubber Ducky (stays upright during rotation & bobs gently!)
      var dc = cellCenter(state.visDuckX, state.visDuckY);
      var bob = prefersReduced ? 0 : Math.sin(state.wavePhase * 1.15) * 2.4;
      ctx.save();
      ctx.translate(dc.x, dc.y + bob);
      ctx.rotate(-state.rotAnimAngle);
      // Soft water shadow under duck
      ctx.beginPath();
      ctx.ellipse(0, cell * 0.30, cell * 0.28, cell * 0.08, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(10, 56, 74, 0.22)";
      ctx.fill();
      var dSize = cell * 0.84;
      if (duckImg.complete && duckImg.naturalWidth > 0) {
        // Flip horizontally so duck faces right toward exit!
        ctx.scale(-1, 1);
        ctx.drawImage(duckImg, -dSize / 2, -dSize / 2, dSize, dSize);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, cell * 0.30, 0, Math.PI * 2);
        ctx.fillStyle = "#f6cd3a";
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
      ctx.restore();

      window.requestAnimationFrame(drawTank);
    }

    loadPuzzle(0);
    window.requestAnimationFrame(drawTank);
  }

  /* ---------- 4. 6-World Ambient Showcase Switcher ---------- */
  var stageCard = document.getElementById("worlds-stage");
  if (stageCard) {
    var worldDataEl = document.getElementById("sd-worlds-data");
    var worlds = [];
    try { worlds = worldDataEl ? JSON.parse(worldDataEl.textContent) : []; } catch (e) { worlds = []; }
    var tabs = Array.prototype.slice.call(stageCard.querySelectorAll(".world-tab"));
    var imgs = Array.prototype.slice.call(stageCard.querySelectorAll(".world-screen-viewport img"));
    var elBadge = document.getElementById("world-level-pill");
    var elIndex = document.getElementById("world-index-num");
    var elTitle = document.getElementById("world-stage-title");
    var elSub = document.getElementById("world-stage-sub");
    var elDesc = document.getElementById("world-stage-desc");
    var elChips = document.getElementById("world-stage-chips");
    var btnPrev = document.getElementById("world-prev");
    var btnNext = document.getElementById("world-next");
    var btnSurprise = document.getElementById("world-surprise");
    var currentIdx = 0;

    function selectWorld(idx) {
      if (!worlds.length) return;
      currentIdx = ((idx % worlds.length) + worlds.length) % worlds.length;
      var w = worlds[currentIdx];
      stageCard.style.setProperty("--stage-accent", w.accent);
      stageCard.style.setProperty("--stage-tint", w.tint);

      tabs.forEach(function (t, i) {
        var on = i === currentIdx;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      imgs.forEach(function (im, i) {
        im.classList.toggle("is-active", i === currentIdx);
      });

      if (elBadge) elBadge.textContent = w.tag;
      if (elIndex) elIndex.textContent = "0" + (currentIdx + 1);
      if (elTitle) elTitle.textContent = w.name;
      if (elSub) elSub.textContent = w.subtitle;
      if (elDesc) elDesc.textContent = w.desc;
      if (elChips && w.chips) {
        elChips.innerHTML = "";
        w.chips.forEach(function (c) {
          var s = document.createElement("span");
          s.className = "mechanic-chip";
          s.textContent = c;
          elChips.appendChild(s);
        });
      }
    }

    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { selectWorld(i); });
    });
    if (btnPrev) btnPrev.addEventListener("click", function () { selectWorld(currentIdx - 1); });
    if (btnNext) btnNext.addEventListener("click", function () { selectWorld(currentIdx + 1); });
    if (btnSurprise) {
      btnSurprise.addEventListener("click", function () {
        var next = currentIdx;
        while (next === currentIdx && worlds.length > 1) {
          next = Math.floor(Math.random() * worlds.length);
        }
        selectWorld(next);
      });
    }
    selectWorld(0);
  }

  /* ---------- 5. Interactive Ducky's Pond Live Widget Toy ---------- */
  var pondWidget = document.getElementById("pond-widget");
  if (pondWidget) {
    var pondDataEl = document.getElementById("sd-pond-data");
    var PL = {};
    try { PL = pondDataEl ? JSON.parse(pondDataEl.textContent) : {}; } catch (e) { PL = {}; }
    var pondPrefix = pondWidget.getAttribute("data-prefix") || "";
    var pondDuck = document.getElementById("pond-duck-img");
    var pondCrown = document.getElementById("pond-crown-img");
    var pondStatus = document.getElementById("pond-status-pill");
    var pondFx = document.getElementById("pond-fx-layer");
    var moodBtns = Array.prototype.slice.call(document.querySelectorAll("[data-pond-mood]"));
    var keepsakeBtns = Array.prototype.slice.call(document.querySelectorAll("[data-keepsake]"));
    var charmEls = Array.prototype.slice.call(pondWidget.querySelectorAll(".pond-charm"));
    var btnWave = document.getElementById("pond-wave-btn");
    var btnFeed = document.getElementById("pond-feed-btn");
    var mood = "sunset";
    var actionTimer = null;

    function spawnFx(emoji) {
      if (!pondFx) return;
      var el = document.createElement("span");
      el.className = "pond-float-fx";
      el.textContent = emoji;
      el.style.left = (32 + Math.random() * 14) + "%";
      pondFx.appendChild(el);
      window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1300);
    }

    function setRestPose() {
      if (!pondDuck) return;
      if (mood === "night") {
        pondDuck.src = pondPrefix + "images/ducks/duck-sleep.png";
        if (pondStatus) pondStatus.textContent = PL.sleep || "Snoozing softly";
      } else {
        pondDuck.src = pondPrefix + "images/ducks/duck-float.png";
        if (pondStatus) pondStatus.textContent = PL.idle || "Floating calmly";
      }
    }

    function setMood(nextMood) {
      mood = nextMood;
      pondWidget.setAttribute("data-mood", mood);
      moodBtns.forEach(function (b) {
        b.classList.toggle("is-active", b.getAttribute("data-pond-mood") === mood);
      });
      window.clearTimeout(actionTimer);
      setRestPose();
    }

    function syncKeepsakes() {
      var lit = 0;
      keepsakeBtns.forEach(function (btn) {
        var key = btn.getAttribute("data-keepsake");
        var on = btn.classList.contains("is-on");
        if (on) lit += 1;
        charmEls.forEach(function (c) {
          if (c.getAttribute("data-k") === key) c.classList.toggle("is-on", on);
        });
      });
      if (pondCrown) {
        pondCrown.classList.toggle("is-visible", lit === keepsakeBtns.length && lit > 0);
      }
    }

    moodBtns.forEach(function (b) {
      b.addEventListener("click", function () { setMood(b.getAttribute("data-pond-mood")); });
    });

    keepsakeBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        b.classList.toggle("is-on");
        syncKeepsakes();
      });
    });

    if (btnWave) {
      btnWave.addEventListener("click", function () {
        window.clearTimeout(actionTimer);
        if (pondDuck) pondDuck.src = pondPrefix + "images/ducks/duck-wave.png";
        if (pondStatus) pondStatus.textContent = PL.wave || "Happy to see you!";
        spawnFx("💛");
        actionTimer = window.setTimeout(function () {
          if (pondDuck) pondDuck.src = pondPrefix + "images/ducks/duck-greet.png";
          actionTimer = window.setTimeout(setRestPose, 1800);
        }, 1200);
      });
    }

    if (btnFeed) {
      btnFeed.addEventListener("click", function () {
        window.clearTimeout(actionTimer);
        if (pondDuck) pondDuck.src = pondPrefix + "images/ducks/duck-peck.png";
        if (pondStatus) pondStatus.textContent = PL.feed || "Pecking pond snacks";
        spawnFx("🍃");
        actionTimer = window.setTimeout(function () {
          if (pondDuck) pondDuck.src = pondPrefix + "images/ducks/duck-preen.png";
          if (pondStatus) pondStatus.textContent = PL.preen || "Preening feathers";
          actionTimer = window.setTimeout(setRestPose, 1800);
        }, 1400);
      });
    }

    syncKeepsakes();
    setMood("sunset");
  }
})();
