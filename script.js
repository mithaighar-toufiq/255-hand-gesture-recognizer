(function () {
  "use strict";

  var FINGERS = ["Thumb", "Index", "Middle", "Ring", "Pinky"];

  // Rule table: pattern is thumb,index,middle,ring,pinky where 1 = extended.
  var GESTURES = [
    { pattern: "00000", name: "Fist", desc: "All fingers folded. A closed hand.", action: "Pause playback", actionId: "pause" },
    { pattern: "11111", name: "Open Palm", desc: "All five fingers extended, palm facing forward.", action: "Hold and stop", actionId: "hold" },
    { pattern: "10000", name: "Thumbs Up", desc: "Only the thumb is extended, pointing up.", action: "Volume up", actionId: "volume-up" },
    { pattern: "01100", name: "Peace", desc: "Index and middle fingers extended in a V shape.", action: "Next slide", actionId: "next-slide" },
    { pattern: "01000", name: "Pointing", desc: "Only the index finger is extended.", action: "Move cursor", actionId: "move-cursor" },
    { pattern: "01001", name: "Rock On", desc: "Index and pinky extended, middle fingers folded.", action: "Play or resume", actionId: "play" },
    { pattern: "01110", name: "Three Fingers", desc: "Index, middle and ring fingers extended.", action: "Previous slide", actionId: "prev-slide" },
    { pattern: "01111", name: "Four Fingers", desc: "All fingers extended except the thumb.", action: "Volume down", actionId: "volume-down" },
    { pattern: "11000", name: "L Shape", desc: "Thumb and index extended at a right angle.", action: "Mute or unmute", actionId: "mute" },
    { pattern: "10001", name: "Shaka", desc: "Thumb and pinky extended, middle fingers folded. Also called call-me.", action: "Play or pause toggle", actionId: "toggle-play" },
    { pattern: "11001", name: "I Love You", desc: "Thumb, index and pinky extended. This combines the sign language letters I, L and Y.", action: "Jump to last slide", actionId: "last-slide" },
    { pattern: "00001", name: "Pinky Only", desc: "Only the pinky finger is extended.", action: "Cursor to corner", actionId: "cursor-corner" },
    { pattern: "00100", name: "Middle Only", desc: "Only the middle finger is extended. This is a rude gesture in many places, so no action is mapped to it.", action: "No action mapped", actionId: "none" }
  ];

  var SLIDES = ["Welcome", "How landmarks work", "Rule table demo", "Thank you"];
  var CURSOR_SPOTS = [[20, 120], [120, 60], [230, 110], [80, 30], [260, 40]];

  function normalizePattern(input) {
    if (typeof input === "string") {
      if (!/^[01]{5}$/.test(input)) return null;
      return input;
    }
    if (Array.isArray(input) && input.length === 5) {
      var out = "";
      for (var i = 0; i < 5; i++) {
        if (typeof input[i] !== "boolean") return null;
        out += input[i] ? "1" : "0";
      }
      return out;
    }
    return null;
  }

  function hamming(a, b) {
    var d = 0;
    for (var i = 0; i < 5; i++) if (a[i] !== b[i]) d++;
    return d;
  }

  function nearestGesture(pattern) {
    var best = null;
    GESTURES.forEach(function (g) {
      var d = hamming(pattern, g.pattern);
      if (!best || d < best.distance) best = { name: g.name, pattern: g.pattern, distance: d };
    });
    return best;
  }

  function classify(input) {
    var pattern = normalizePattern(input);
    if (pattern === null) {
      return { error: "Pattern must be five 0/1 characters or five booleans.", pattern: null, exact: false, name: "Invalid pattern" };
    }
    var extended = pattern.split("").filter(function (c) { return c === "1"; }).length;
    var near = nearestGesture(pattern);
    for (var i = 0; i < GESTURES.length; i++) {
      if (GESTURES[i].pattern === pattern) {
        return {
          pattern: pattern, exact: true, extended: extended,
          name: GESTURES[i].name, desc: GESTURES[i].desc,
          action: GESTURES[i].action, actionId: GESTURES[i].actionId,
          nearest: near
        };
      }
    }
    return {
      pattern: pattern, exact: false, extended: extended,
      name: "Unknown Combination",
      desc: "This finger pattern is not in the rule table, so no action runs. The closest known gesture is " + near.name + ", which differs by " + near.distance + (near.distance === 1 ? " finger." : " fingers."),
      action: "No action mapped", actionId: "none",
      nearest: near
    };
  }

  // ---- Stage state (pure transition, easy to test) ----
  function freshStage() {
    return { playing: false, volume: 50, muted: false, volumeBeforeMute: 50, slide: 0, cursor: 0, lastAction: "None yet" };
  }

  function applyAction(state, actionId) {
    var s = {
      playing: state.playing, volume: state.volume, muted: state.muted,
      volumeBeforeMute: state.volumeBeforeMute, slide: state.slide,
      cursor: state.cursor, lastAction: state.lastAction
    };
    switch (actionId) {
      case "pause": s.playing = false; s.lastAction = "Paused playback"; break;
      case "play": s.playing = true; s.lastAction = "Started playback"; break;
      case "toggle-play":
        s.playing = !s.playing;
        s.lastAction = s.playing ? "Started playback" : "Paused playback";
        break;
      case "hold":
        s.playing = false; s.cursor = 0; s.lastAction = "Held: playback stopped, cursor reset";
        break;
      case "volume-up":
        s.muted = false;
        s.volume = Math.min(100, s.volume + 10);
        s.lastAction = "Volume up to " + s.volume + "%";
        break;
      case "volume-down":
        s.volume = Math.max(0, s.volume - 10);
        s.lastAction = "Volume down to " + s.volume + "%";
        break;
      case "mute":
        if (s.muted) {
          s.muted = false; s.volume = s.volumeBeforeMute;
          s.lastAction = "Unmuted, volume back to " + s.volume + "%";
        } else {
          s.muted = true; s.volumeBeforeMute = s.volume; s.volume = 0;
          s.lastAction = "Muted";
        }
        break;
      case "next-slide":
        s.slide = Math.min(SLIDES.length - 1, s.slide + 1);
        s.lastAction = "Next slide: " + SLIDES[s.slide];
        break;
      case "prev-slide":
        s.slide = Math.max(0, s.slide - 1);
        s.lastAction = "Previous slide: " + SLIDES[s.slide];
        break;
      case "last-slide":
        s.slide = SLIDES.length - 1;
        s.lastAction = "Jumped to last slide: " + SLIDES[s.slide];
        break;
      case "move-cursor":
        s.cursor = (s.cursor + 1) % CURSOR_SPOTS.length;
        s.lastAction = "Cursor moved to spot " + (s.cursor + 1);
        break;
      case "cursor-corner":
        s.cursor = 0;
        s.lastAction = "Cursor moved to corner";
        break;
      default:
        s.lastAction = "No action mapped for this gesture";
    }
    return s;
  }

  // ---- Storage (guarded: file pages and private modes may block it) ----
  function storeGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* keep running in memory */ }
  }

  // ---- Finger geometry for the skeleton drawing ----
  var GEOMETRY = [
    { base: [112, 292], lengths: [46, 38, 30], extended: [-128, -128, -128], folded: [-72, -18, 32] },
    { base: [148, 205], lengths: [52, 38, 30], extended: [-97, -97, -97], folded: [-55, 2, 62] },
    { base: [192, 192], lengths: [58, 42, 32], extended: [-90, -90, -90], folded: [-50, 8, 68] },
    { base: [236, 198], lengths: [54, 40, 30], extended: [-83, -83, -83], folded: [-45, 14, 74] },
    { base: [276, 214], lengths: [42, 30, 24], extended: [-75, -75, -75], folded: [-40, 20, 80] }
  ];

  function fingerPoints(index, isExtended) {
    var g = GEOMETRY[index];
    var angles = isExtended ? g.extended : g.folded;
    var points = [[g.base[0], g.base[1]]];
    var x = g.base[0], y = g.base[1];
    for (var i = 0; i < 3; i++) {
      var rad = angles[i] * Math.PI / 180;
      x += g.lengths[i] * Math.cos(rad);
      y += g.lengths[i] * Math.sin(rad);
      points.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    }
    return points;
  }

  // ---- App state ----
  var fingers = storeGet("p255-fingers", [true, true, true, true, true]);
  if (!Array.isArray(fingers) || fingers.length !== 5 || fingers.some(function (f) { return typeof f !== "boolean"; })) {
    fingers = [true, true, true, true, true];
  }
  var stage = freshStage();
  var history = storeGet("p255-history", []);
  if (!Array.isArray(history)) history = [];
  var score = storeGet("p255-score", { score: 0, streak: 0, best: 0 });
  if (!score || typeof score.score !== "number") score = { score: 0, streak: 0, best: 0 };
  var lastGestureName = null;
  var challengeTarget = null;
  var camStream = null;

  function el(id) { return document.getElementById(id); }

  function drawHand() {
    var parts = [];
    parts.push('<rect x="168" y="330" width="76" height="72" rx="14" fill="#0e5a50" stroke="#2a7a6a" stroke-width="2"/>');
    parts.push('<polygon points="112,292 148,205 192,192 236,198 276,214 292,300 262,352 150,352 118,322" fill="#0e5a50" stroke="#2a7a6a" stroke-width="2" stroke-linejoin="round"/>');
    var landmark = 1;
    for (var f = 0; f < 5; f++) {
      var pts = fingerPoints(f, fingers[f]);
      var color = fingers[f] ? "#f5b942" : "#5f8a7e";
      var line = pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
      parts.push('<polyline points="' + line + '" fill="none" stroke="' + color + '" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>');
      parts.push('<polyline points="' + line + '" fill="none" stroke="#041915" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>');
      pts.forEach(function (p) {
        parts.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" fill="#7ee0c3" stroke="#041915" stroke-width="2"/>');
        parts.push('<text x="' + (p[0] + 9) + '" y="' + (p[1] - 7) + '" font-size="11" fill="#b9d6cc">' + landmark + "</text>");
        landmark++;
      });
    }
    parts.push('<circle cx="206" cy="382" r="7" fill="#7ee0c3" stroke="#041915" stroke-width="2"/>');
    parts.push('<text x="218" y="378" font-size="11" fill="#b9d6cc">0 wrist</text>');
    el("handSvg").innerHTML = parts.join("");
  }

  function renderStage() {
    el("slideTitle").textContent = SLIDES[stage.slide];
    el("slideMeta").textContent = "Slide " + (stage.slide + 1) + " of " + SLIDES.length;
    el("playState").textContent = stage.playing ? "Playing" : "Paused";
    el("volumeText").textContent = stage.volume + "%" + (stage.muted ? " (muted)" : "");
    el("volumeBar").style.width = stage.volume + "%";
    el("lastAction").textContent = stage.lastAction;
    var spot = CURSOR_SPOTS[stage.cursor];
    el("cursorDot").style.left = spot[0] + "px";
    el("cursorDot").style.top = spot[1] + "px";
  }

  function renderHistory() {
    var list = el("historyList");
    list.innerHTML = "";
    history.slice(0, 20).forEach(function (h) {
      var li = document.createElement("li");
      var left = document.createElement("span");
      left.textContent = h.name + " (" + h.pattern + ")";
      var time = document.createElement("time");
      var d = new Date(h.time);
      time.textContent = isNaN(d.getTime()) ? "" : d.toLocaleTimeString();
      li.appendChild(left);
      li.appendChild(time);
      list.appendChild(li);
    });
    el("historyEmpty").hidden = history.length > 0;
  }

  function renderScore() {
    el("scoreText").textContent = String(score.score);
    el("streakText").textContent = String(score.streak);
    el("bestText").textContent = String(score.best);
  }

  function renderToggles() {
    var wrap = el("fingerToggles");
    wrap.innerHTML = "";
    FINGERS.forEach(function (name, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "fingerBtn";
      b.setAttribute("aria-pressed", fingers[i] ? "true" : "false");
      b.textContent = name + ": " + (fingers[i] ? "extended" : "folded");
      b.addEventListener("click", function () {
        fingers[i] = !fingers[i];
        update(true);
      });
      wrap.appendChild(b);
    });
  }

  function renderPresets(activePattern) {
    var wrap = el("presetGrid");
    wrap.innerHTML = "";
    GESTURES.forEach(function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "presetBtn" + (g.pattern === activePattern ? " active" : "");
      b.textContent = g.name;
      b.addEventListener("click", function () {
        fingers = g.pattern.split("").map(function (c) { return c === "1"; });
        update(true);
      });
      wrap.appendChild(b);
    });
  }

  function update(runAction) {
    var result = classify(fingers);
    drawHand();
    renderToggles();
    renderPresets(result.pattern);
    el("patternText").textContent = result.pattern.split("").join(" ");
    el("gestureName").textContent = result.name;
    el("gestureDesc").textContent = result.desc;
    el("matchType").textContent = result.exact ? "Exact rule match" : "No rule - nearest shown below";
    el("extendedCount").textContent = result.extended + " of 5";
    el("mappedAction").textContent = result.action;
    el("nearestGesture").textContent = result.exact
      ? result.name + " (itself)"
      : result.nearest.name + " (differs by " + result.nearest.distance + ")";
    storeSet("p255-fingers", fingers);

    if (runAction && result.name !== lastGestureName) {
      stage = applyAction(stage, result.actionId);
      renderStage();
      history.unshift({ name: result.name, pattern: result.pattern, time: new Date().toISOString() });
      history = history.slice(0, 50);
      storeSet("p255-history", history);
      renderHistory();
    }
    lastGestureName = result.name;
    return result;
  }

  // ---- Challenge ----
  function pickTarget() {
    var pool = GESTURES.filter(function (g) { return g.actionId !== "none"; });
    var pick = pool[Math.floor(Math.random() * pool.length)];
    if (challengeTarget && pool.length > 1) {
      while (pick.pattern === challengeTarget.pattern) {
        pick = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    challengeTarget = pick;
    el("challengeTarget").textContent = pick.name;
    el("challengeMsg").textContent = "Set the fingers to match, then press Check.";
    el("btnCheckChallenge").disabled = false;
    el("btnSkipChallenge").disabled = false;
  }

  el("btnStartChallenge").addEventListener("click", pickTarget);
  el("btnSkipChallenge").addEventListener("click", function () {
    score.streak = 0;
    storeSet("p255-score", score);
    renderScore();
    pickTarget();
  });
  el("btnCheckChallenge").addEventListener("click", function () {
    if (!challengeTarget) return;
    var result = classify(fingers);
    if (result.pattern === challengeTarget.pattern) {
      score.score += 10;
      score.streak += 1;
      if (score.streak > score.best) score.best = score.streak;
      el("challengeMsg").textContent = "Correct. That is " + challengeTarget.name + ". Plus 10 points. Next target coming up.";
      storeSet("p255-score", score);
      renderScore();
      pickTarget();
    } else {
      score.streak = 0;
      storeSet("p255-score", score);
      renderScore();
      el("challengeMsg").textContent = "Not yet. Your hand currently shows " + result.name + ". Target is " + challengeTarget.name + " - adjust the fingers and check again.";
    }
  });

  el("btnResetStage").addEventListener("click", function () {
    stage = freshStage();
    renderStage();
  });
  el("btnClearHistory").addEventListener("click", function () {
    history = [];
    storeSet("p255-history", history);
    renderHistory();
  });

  // ---- Optional camera preview (guarded, preview only) ----
  el("btnCamStart").addEventListener("click", function () {
    var msg = el("camMsg");
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      msg.textContent = "Camera preview is not available in this browser or context. The finger lab above works fully without it.";
      return;
    }
    msg.textContent = "Asking the browser for camera permission...";
    navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then(function (stream) {
      camStream = stream;
      var video = el("camVideo");
      video.srcObject = stream;
      video.hidden = false;
      el("btnCamStart").disabled = true;
      el("btnCamStop").disabled = false;
      msg.textContent = "Camera preview is on. Reminder: no gesture detection runs on this feed - it is a preview only.";
    }).catch(function (err) {
      msg.textContent = "Camera could not start (" + (err && err.name ? err.name : "unknown error") + "). Permission may have been denied, or this page needs https or localhost. The finger lab above works fully without it.";
    });
  });
  el("btnCamStop").addEventListener("click", function () {
    if (camStream) {
      camStream.getTracks().forEach(function (t) { t.stop(); });
      camStream = null;
    }
    var video = el("camVideo");
    video.srcObject = null;
    video.hidden = true;
    el("btnCamStart").disabled = false;
    el("btnCamStop").disabled = true;
    el("camMsg").textContent = "Camera is off.";
  });

  renderStage();
  renderHistory();
  renderScore();
  update(false);

  window.GestureLab = {
    FINGERS: FINGERS,
    GESTURES: GESTURES,
    classify: classify,
    hamming: hamming,
    nearestGesture: nearestGesture,
    applyAction: applyAction,
    freshStage: freshStage,
    fingerPoints: fingerPoints,
    setFingers: function (arr) { fingers = arr.slice(); return update(true); },
    getStage: function () { return stage; }
  };
})();
