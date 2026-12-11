/* Original pixel artwork, rendered at half resolution for a crisp arcade field. */
(() => {
  "use strict";
  const W = 960,
    H = 480,
    TOP = 72,
    BOTTOM = 408,
    PX = 13.5,
    PY = (BOTTOM - TOP) / 53.3;
  const scene = document.createElement("canvas");
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const paint = (g, x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(
      Math.round(x / 2) * 2,
      Math.round(y / 2) * 2,
      Math.max(2, Math.round(w / 2) * 2),
      Math.max(2, Math.round(h / 2) * 2),
    );
  };
  function text(g, value, x, y, size, color, align = "center") {
    g.font = `${size}px Rivals, monospace`;
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(
      String(value).toUpperCase(),
      Math.round(x / 2) * 2,
      Math.round(y / 2) * 2,
    );
  }
  function line(g, points, color, width = 2, dash = []) {
    g.beginPath();
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineJoin = "miter";
    g.lineCap = "butt";
    g.setLineDash(dash);
    points.forEach(([x, y], i) =>
      i
        ? g.lineTo(Math.round(x / 2) * 2, Math.round(y / 2) * 2)
        : g.moveTo(Math.round(x / 2) * 2, Math.round(y / 2) * 2),
    );
    g.stroke();
    g.setLineDash([]);
  }
  function ring(g, x, y, color, rx = 12, ry = 5) {
    g.beginPath();
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
  }
  function shade(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${Math.min(255, Math.round((n >> 16) * factor))},${Math.min(255, Math.round(((n >> 8) & 255) * factor))},${Math.min(255, Math.round((n & 255) * factor))})`;
  }
  const playerPixels = [
    "....HHHHH.....",
    "...HHHHHHH....",
    "...HHWWHHFF...",
    "...HHWWSSEF...",
    "....HSSSSFF...",
    "...JJJJJ......",
    "..JJJJJJJ.....",
    ".SJJJWWJJJS...",
    ".SSJJWWJJSS...",
    "...JJJJJJ.....",
    "...PPPPPP.....",
    "...PP.PPP.....",
  ];
  function sprite(g, p, color, x, y, time, carrier = false) {
    if (x < -30 || x > W + 70) return;
    const moving = Math.hypot(p.vx || 0, p.vy || 0) > 0.7;
    const frame = moving ? Math.floor(p.anim || time * 12) % 4 : 0;
    const dir = moving
      ? (p.vx || 0) < -0.5
        ? -1
        : 1
      : ["DL", "DB", "S"].includes(p.type)
        ? -1
        : 1;
    const fallen = (p.stumble || 0) > 0 || p.fallen;
    g.save();
    g.translate(Math.round(x / 2) * 2, Math.round(y / 2) * 2);
    paint(g, -10, 1, 23, 4, "#235c2980");
    if (fallen || p.diving) {
      g.translate(0, -3);
      g.rotate((Math.PI / 2) * dir);
    }
    if (p.catchPose > 0) g.translate(0, -Math.sin(p.catchPose * 8) * 5);
    g.scale(dir, 1);
    const colors = {
      H: color,
      W: "#ffffff",
      S: p.number % 3 ? "#f1b681" : "#9d623e",
      E: "#192241",
      F: "#d6dce1",
      J: color,
      P: "#f3f2e7",
    };
    for (let row = 0; row < playerPixels.length; row++)
      for (let col = 0; col < playerPixels[row].length; col++) {
        const c = colors[playerPixels[row][col]];
        if (c) paint(g, -14 + col * 2, -30 + row * 2, 2, 2, c);
      }
    const stride = frame === 1 ? 4 : frame === 3 ? -4 : 0;
    paint(g, -7 - stride, -6, 5, 6, "#f2f1e8");
    paint(g, 3 + stride, -6, 5, 6, "#f2f1e8");
    paint(g, -8 - stride, -1, 8, 3, "#1a2440");
    paint(g, 3 + stride, -1, 8, 3, "#1a2440");
    if (carrier) {
      paint(g, 8, -14, 9, 5, "#9c572e");
      paint(g, 10, -14, 2, 4, "#f2e5c9");
    }
    if (p.throwPose > 0) {
      paint(g, -10, -23, 4, 7, colors.S);
    }
    g.restore();
  }
  function drawRoutes(g, receivers, sx, sy, opacity = 1) {
    g.save();
    g.globalAlpha = opacity;
    receivers.forEach((p, i) => {
      if (!p.points?.length) return;
      const pts = [
        [sx(p.baseX ?? p.x), sy(p.baseY ?? p.y)],
        ...p.points.map((q) => [sx(q.x), sy(q.y)]),
      ];
      const color = i === 4 ? "#51b5fb" : "#9afe55";
      line(g, pts, "#153e28", 5);
      line(g, pts, color, 3);
      const end = pts.at(-1),
        prev = pts.at(-2),
        angle = Math.atan2(end[1] - prev[1], end[0] - prev[0]);
      line(
        g,
        [
          [
            end[0] - Math.cos(angle - 0.6) * 10,
            end[1] - Math.sin(angle - 0.6) * 10,
          ],
          end,
          [
            end[0] - Math.cos(angle + 0.6) * 10,
            end[1] - Math.sin(angle + 0.6) * 10,
          ],
        ],
        color,
        3,
      );
    });
    g.restore();
  }
  function stands(g, width, time, s) {
    paint(g, 0, 0, width, TOP, "#899b9c");
    paint(g, 0, BOTTOM, width, H - BOTTOM, "#899b9c");
    const shirts = [
      "#f4f4e8",
      "#df5b45",
      "#ebc747",
      "#487bc5",
      "#b4ccda",
      "#1e3b72",
      "#e3a782",
    ];
    for (let row = 0; row < 4; row++) {
      for (let x = 0; x < width; x += 14) {
        const n = (x * 37 + row * 19) % 23;
        const col = n < 7 && s ? s.colors[n % 2] : shirts[n % shirts.length];
        const dx = x + (row % 2) * 6;
        for (const y of [row * 10, H - 40 + row * 10]) {
          paint(g, dx + 2, y, 4, 4, n % 3 ? "#edbb8d" : "#925735");
          paint(g, dx, y + 4, 8, 5, col);
        }
      }
    }
    paint(g, 0, 43, width, 17, "#273c67");
    paint(g, 0, 43, width, 2, "#c2d8ee");
    for (let x = 0; x < width; x += 270)
      text(g, "RETRO RIVALS", x + 130, 56, 12, "#f4eb72");
    paint(g, 0, 60, width, 12, "#b2b8a9");
    paint(g, 0, BOTTOM, width, 24, "#b2b8a9");
    for (let x = 15; x < width; x += 42) {
      paint(g, x, 62, 4, 4, "#e3b88c");
      paint(g, x - 2, 66, 8, 6, "#fff");
      paint(g, x + 10, BOTTOM + 5, 4, 4, "#d5a977");
      paint(g, x + 8, BOTTOM + 9, 8, 9, "#f4f4e5");
    }
  }
  function ball(g, x, y, time) {
    paint(g, x - 5, y - 3, 10, 6, "#613c22");
    paint(g, x - 3, y - 4, 6, 6, "#b1713f");
    paint(g, x - 1, y - 3, 2, 4, "#f5e7cc");
  }
  function draw(canvas, s, time, alpha = 1) {
    const width = canvas.width;
    if (scene.width !== Math.ceil(width / 2))
      scene.width = Math.ceil(width / 2);
    if (scene.height !== H / 2) scene.height = H / 2;
    const g = scene.getContext("2d");
    g.setTransform(0.5, 0, 0, 0.5, 0, 0);
    g.imageSmoothingEnabled = false;
    paint(g, 0, 0, width, H, "#53963c");
    stands(g, width, time, s);
    const sx = (x) => (x - s.cam) * PX,
      sy = (y) => TOP + y * PY;
    g.save();
    g.beginPath();
    g.rect(0, TOP, width, BOTTOM - TOP);
    g.clip();
    paint(g, 0, TOP, width, BOTTOM - TOP, "#529b3c");
    for (let x = -10; x < 110; x += 5)
      paint(
        g,
        sx(x),
        TOP,
        PX * 5,
        BOTTOM - TOP,
        x % 10 === 0 ? "#559e3f" : "#50963b",
      );
    for (const end of [-10, 100]) {
      const team = end === 100 ? 1 - s.pos : s.pos;
      paint(g, sx(end), TOP, PX * 10, BOTTOM - TOP, s.colors[team]);
      g.save();
      g.translate(sx(end + 5), sy(26.65));
      g.rotate(-Math.PI / 2);
      text(g, s.names[team], 0, 9, 24, "#ffffff");
      g.restore();
    }
    for (let x = 0; x <= 100; x += 5) {
      line(
        g,
        [
          [sx(x), TOP],
          [sx(x), BOTTOM],
        ],
        "#e8f0d5",
        x % 10 === 0 ? 3 : 2,
      );
      if (x > 0 && x < 100 && x % 10 === 0) {
        text(g, Math.min(x, 100 - x), sx(x) + 18, TOP + 42, 22, "#ecf4de");
        g.save();
        g.translate(sx(x) - 18, BOTTOM - 22);
        g.rotate(Math.PI);
        text(g, Math.min(x, 100 - x), 0, 0, 22, "#ecf4de");
        g.restore();
      }
    }
    for (let x = 1; x < 100; x++)
      for (const y of [2, 20, 33.3, 51.3])
        paint(g, sx(x), sy(y), 2, 6, "#e8f1d4");
    text(g, "R R", sx(50), sy(27) + 16, 45, "#ffffff30");
    if (s.offense.length) {
      line(
        g,
        [
          [sx(s.los), TOP],
          [sx(s.los), BOTTOM],
        ],
        "#5bd2fd",
        3,
      );
      line(
        g,
        [
          [sx(s.line), TOP],
          [sx(s.line), BOTTOM],
        ],
        "#ffec32",
        3,
      );
      if (s.mode === "ready") drawRoutes(g, s.receivers, sx, sy);
    }
    g.restore();
    paint(g, 0, TOP - 2, width, 4, "#f5f5ea");
    paint(g, 0, BOTTOM - 2, width, 4, "#f5f5ea");
    for (let x = 0; x <= 100; x += 10) {
      paint(g, sx(x) - 2, TOP - 9, 4, 8, "#ff9547");
      paint(g, sx(x) - 2, BOTTOM, 4, 9, "#ff9547");
    }
    if (s.offense.length) {
      const pocket = s.carrier === s.qb && !s.qb?.running && !s.flight;
      if (pocket && s.rb) {
        ring(g, sx(s.rb.x), sy(s.rb.y) + 2, "#54c7ff", 15, 6);
        ring(g, sx(s.rb.x), sy(s.rb.y) + 2, "#54c7ff", 11, 4);
      }
      if (s.carrier)
        ring(g, sx(s.carrier.x), sy(s.carrier.y) + 2, "#ffe64e", 12, 5);
      const entities = [
        ...s.offense.map((p) => ({ p, col: s.colors[s.pos] })),
        ...s.defense.map((p) => ({ p, col: s.colors[1 - s.pos] })),
      ].sort((a, b) => a.p.y - b.p.y);
      for (const { p, col } of entities) {
        const x = (p.prevX ?? p.x) + (p.x - (p.prevX ?? p.x)) * alpha,
          y = (p.prevY ?? p.y) + (p.y - (p.prevY ?? p.y)) * alpha;
        sprite(g, p, col, sx(x), sy(y), time, p === s.carrier);
      }
      if (s.mode === "ready")
        for (const p of s.receivers) {
          text(g, p.type, sx(p.x), sy(p.y) - 38, 10, "#ffe546");
          text(g, "*", sx(p.x), sy(p.y) - 51, 10, "#ffe546");
        }
    }
    if (s.flight) {
      const f = s.flight,
        t = clamp(f.t / f.duration, 0, 1),
        x = sx(s.ball.x),
        y = sy(s.ball.y),
        height = Math.sin(Math.PI * t) * f.arc;
      paint(g, x - 5, y, 10, 3, "#254f2980");
      ball(g, x, y - height - 12, time);
      ring(g, sx(f.tx), sy(f.ty), "#ffffff80", 9, 4);
    }
    if (s.drag && s.carrier === s.qb && !s.qb.running && s.aim) {
      const a = s.aim,
        arc = s.passType === "bullet" ? 12 : Math.min(84, 34 + a.yards * 1.05);
      for (let i = 1; i <= 24; i++) {
        const t = i / 24,
          x = sx(s.qb.x + (a.x - s.qb.x) * t),
          y =
            sy(s.qb.y + (a.y - s.qb.y) * t) - Math.sin(Math.PI * t) * arc - 12;
        paint(g, x - 2, y - 2, 4, 4, "#fff9e9");
      }
      ring(g, sx(a.x), sy(a.y), "#fff7cf", 10, 5);
      if (a.x < s.qb.x - 1.5)
        text(g, "QB RUN", sx(s.qb.x), sy(s.qb.y) - 48, 12, "#ffe64e");
      else if (s.passType === "bullet")
        text(g, "BULLET", sx(s.qb.x), sy(s.qb.y) - 48, 12, "#ffe64e");
    }
    for (const fx of s.effects) {
      g.globalAlpha = clamp(fx.life / fx.maxLife, 0, 1);
      paint(g, sx(fx.x), sy(fx.y) - fx.z, fx.size, fx.size, fx.color);
      g.globalAlpha = 1;
    }
    if (s.flashTime > 0) {
      const size = s.flash.length > 22 ? 20 : 28,
        span = Math.min(width - 24, s.flash.length * size * 0.66 + 40),
        y = H / 2 - 14;
      paint(g, width / 2 - span / 2 - 4, y - 29, span + 8, 57, "#1b2747");
      paint(g, width / 2 - span / 2, y - 25, span, 49, "#ffffff");
      paint(g, width / 2 - span / 2 + 4, y - 21, span - 8, 41, "#1b2747");
      text(g, s.flash, width / 2, y + 7, size, "#ffe64e");
    }
    const out = canvas.getContext("2d");
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.imageSmoothingEnabled = false;
    out.clearRect(0, 0, canvas.width, canvas.height);
    out.drawImage(scene, 0, 0, canvas.width, canvas.height);
  }
  function mini(canvas, play, flipped) {
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, canvas.width, canvas.height);
    paint(g, 0, 0, canvas.width, canvas.height, "#263e68");
    for (let x = 20; x < canvas.width; x += 30)
      line(
        g,
        [
          [x, 0],
          [x, canvas.height],
        ],
        "#3b5982",
        2,
      );
    drawRoutes(
      g,
      RivalsPlaybook.build(play, 0, flipped),
      (x) => 24 + (x / 50) * (canvas.width - 30),
      (y) => 8 + (y / 53.3) * (canvas.height - 16),
    );
  }
  function cover(canvas) {
    const mock = {
      cam: 2,
      pos: 0,
      names: ["HOME", "AWAY"],
      colors: ["#2877d7", "#d9403b"],
      offense: [],
      defense: [],
      receivers: [],
      effects: [],
      los: 25,
      line: 35,
      mode: "ready",
      flashTime: 0,
    };
    const play = RivalsPlaybook.plays.find((p) => p.id === "slants"),
      receivers = RivalsPlaybook.build(play, 25);
    mock.receivers = receivers;
    mock.offense = [{ x: 20, y: 26.65, type: "QB", number: 7 }, ...receivers];
    mock.qb = mock.offense[0];
    mock.rb = receivers[4];
    mock.carrier = mock.qb;
    for (let i = 0; i < 5; i++) {
      mock.offense.push({ x: 24.5, y: 22 + i * 2.4, type: "OL" });
      mock.defense.push({ x: 27, y: 22 + i * 2.4, type: "DL" });
    }
    receivers
      .slice(0, 4)
      .forEach((p, i) =>
        mock.defense.push({ x: 31 + i, y: p.y + 2, type: "DB" }),
      );
    canvas.width = 960;
    canvas.height = 360;
    draw(canvas, mock, 0, 1);
  }
  document.fonts?.ready.then(() => {
    const coverCanvas = document.getElementById("coverField");
    if (coverCanvas) cover(coverCanvas);
  });
  window.RivalsStadium = { draw, mini, cover, W, H, TOP, BOTTOM, PX, PY };
})();
