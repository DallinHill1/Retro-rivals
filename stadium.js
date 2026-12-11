/* Hand-drawn canvas artwork. No external images, fonts, or game assets. */
(() => {
  "use strict";
  const W = 1100,
    H = 580,
    TOP = 94,
    BOTTOM = 486,
    PX = 14.1,
    PY = (BOTTOM - TOP) / 53.3;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const turf = document.createElement("canvas");
  turf.width = W;
  turf.height = H;
  const crowd = document.createElement("canvas");
  crowd.width = W;
  crowd.height = H;
  let seed = 8291;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const paint = (g, x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const text = (
    g,
    s,
    x,
    y,
    size,
    color,
    align = "center",
    font = "monospace",
  ) => {
    g.font = `bold ${size}px ${font}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(s, x, y);
  };
  function stroke(g, points, color, width = 1, dash = []) {
    g.beginPath();
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dash);
    points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
    g.setLineDash([]);
  }
  function ellipse(g, x, y, rx, ry, c) {
    g.beginPath();
    g.fillStyle = c;
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  function shade(hex, f) {
    let n = parseInt(hex.slice(1), 16);
    return `rgb(${Math.round((n >> 16) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
  }
  const cg = crowd.getContext("2d");
  paint(cg, 0, 0, W, H, "#12232e");
  for (const area of [
    [1, 61],
    [523, 580],
  ]) {
    for (let y = area[0]; y < area[1]; y += 12) {
      paint(cg, 0, y + 9, W, 3, "#1b3040");
      for (let x = 0; x < W; x += 10) {
        const dx = x + (Math.floor(y / 12) % 2 ? 5 : 0);
        const c = [
          "#cea678",
          "#e3d4af",
          "#be785b",
          "#5e95ab",
          "#d4bd67",
          "#759b9b",
          "#9a6875",
        ][Math.floor(rand() * 7)];
        paint(cg, dx, y, 5, 4, shade(c, 0.75));
        paint(cg, dx - 1, y + 4, 7, 5, c);
        paint(cg, dx, y + 8, 2, 2, "#142b34");
        if (rand() > 0.85) paint(cg, dx - 2, y + 2, 2, 5, c);
      }
    }
  }
  paint(cg, 0, 61, W, 17, "#0d1f2b");
  paint(cg, 0, 61, W, 2, "#668080");
  paint(cg, 0, 516, W, 7, "#10232b");
  for (let x = 35; x < W; x += 215) {
    text(cg, "RETRO RIVALS", x, 73, 10, "#a8c9c1", "left");
    text(cg, "HOME OF THE BIG PLAY", x + 95, 73, 7, "#739697", "left");
  }
  for (let x = 15; x < W; x += 36) {
    paint(cg, x, 79, 5, 5, "#b6c8b2");
    paint(
      cg,
      x - 2,
      84,
      9,
      7,
      ["#d58c51", "#cfc6a7", "#447778"][Math.floor(rand() * 3)],
    );
    paint(cg, x, 499, 5, 5, "#c4c9b7");
    paint(cg, x - 2, 504, 9, 7, "#587d81");
  }
  // Chalkboard-style advertising and small sideline details.
  paint(cg, 792, 62, 120, 15, "#b98535");
  text(cg, "SATURDAY NIGHT", 852, 73, 9, "#fff0c4");
  paint(cg, 188, 498, 75, 11, "#233f4b");
  paint(cg, 735, 498, 75, 11, "#233f4b");
  const tg = turf.getContext("2d");
  paint(tg, 0, TOP, W, BOTTOM - TOP, "#438859");
  for (let i = 0; i < 1800; i++) {
    let x = rand() * W,
      y = TOP + rand() * (BOTTOM - TOP);
    paint(
      tg,
      x,
      y,
      1 + rand() * 2,
      1,
      rand() > 0.5 ? "#ffffff0a" : "#062c1514",
    );
  }
  function arrow(g, x, y, angle, color, size = 8) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(-size, -size * 0.55);
    g.lineTo(0, 0);
    g.lineTo(-size, size * 0.55);
    g.lineWidth = 2.5;
    g.strokeStyle = color;
    g.stroke();
    g.restore();
  }
  function drawRoutes(g, receivers, sx, sy, opacity = 1) {
    g.save();
    g.globalAlpha = opacity;
    for (const p of receivers) {
      if (!p.points?.length) continue;
      let pts = [
        [sx(p.baseX ?? p.x), sy(p.baseY ?? p.y)],
        ...p.points.map((q) => [sx(q.x), sy(q.y)]),
      ];
      g.lineJoin = "round";
      g.lineCap = "round";
      stroke(g, pts, "#062d2044", 5);
      stroke(g, pts, p.color, 2.2, [7, 5]);
      const end = pts.at(-1),
        prev = pts.at(-2);
      arrow(
        g,
        ...end,
        Math.atan2(end[1] - prev[1], end[0] - prev[0]),
        p.color,
        8,
      );
      ellipse(g, ...pts[0], 4, 4, p.color);
    }
    g.restore();
  }
  function sprite(g, p, color, x, y, time, carrier = false) {
    if (x < -35 || x > W + 35) return;
    const vx = p.vx || 0,
      vy = p.vy || 0,
      moving = Math.hypot(vx, vy) > 1,
      dir = vx < -0.4 ? -1 : 1;
    const stride = moving
      ? Math.sin((p.anim || time * 9) + (p.number || 0)) * 3
      : 0;
    const fallen = (p.stumble || 0) > 0 || p.fallen;
    g.save();
    g.translate(x, y);
    ellipse(g, 0, 7, 12, 4, "#0d352f66");
    if (fallen) {
      g.rotate(dir * 0.9);
      g.scale(1, 0.8);
    }
    if (p.diving) {
      g.translate(4, -3);
      g.rotate(0.85);
    }
    if (p.catchPose > 0) g.translate(0, -Math.sin(p.catchPose * 8) * 3);
    g.scale(dir, 1);
    // Dark outline, cleats, cream pants, shoulder pads, striped helmet.
    paint(g, -7, 1, 6, 9 + stride, "#182a30");
    paint(g, 2, 1, 6, 9 - stride, "#182a30");
    paint(g, -6, 1, 4, 7 + stride, "#e6e0ca");
    paint(g, 3, 1, 4, 7 - stride, "#e6e0ca");
    paint(g, -8, 9 + stride, 7, 3, "#142531");
    paint(g, 2, 9 - stride, 9, 3, "#142531");
    paint(g, -10, -14, 21, 16, "#172d36");
    paint(g, -9, -14, 19, 5, color);
    paint(g, -7, -10, 15, 12, color);
    paint(g, -7, -5, 15, 7, shade(color, 0.82));
    paint(g, -8, -13, 4, 2, "#fff5dd");
    paint(g, 6, -13, 4, 2, "#fff5dd");
    const reach = p.catchPose > 0 ? -18 : -5;
    paint(g, -12, reach, 4, 9, color);
    paint(g, 10, reach, 4, 8, color);
    paint(g, -12, reach + 6, 4, 4, "#bd8d67");
    paint(g, 10, reach + 5, 4, 4, "#d6a579");
    paint(g, -6, -25, 14, 12, "#10232c");
    paint(g, -5, -25, 13, 10, color);
    paint(g, -2, -25, 3, 9, "#f6edd7");
    paint(g, -5, -25, 10, 2, shade(color, 1.16));
    paint(g, 7, -21, 4, 6, "#be9771");
    paint(g, 8, -21, 5, 2, "#b7c9c1");
    paint(g, 11, -20, 2, 6, "#b7c9c1");
    paint(g, 7, -15, 6, 2, "#9eb1a9");
    paint(g, -6, -1, 15, 2, "#142c35");
    if (p.type !== "QB" && p.type !== "OL" && p.number) {
      g.save();
      g.scale(dir, 1);
      text(g, String(p.number), 0, -5, 7, "#fff1d7");
      g.restore();
    }
    if (carrier) {
      paint(g, 9, -7, 7, 4, "#663d26");
      paint(g, 11, -7, 1, 4, "#f3dfb6");
    }
    g.restore();
    if (carrier) {
      g.save();
      g.strokeStyle = "#ffdf72";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y + 10, 14, 5, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }
  function draw(canvas, s, time, alpha = 1) {
    const W = canvas.width;
    const g = canvas.getContext("2d");
    g.setTransform(1, 0, 0, canvas.height / H, 0, 0);
    g.imageSmoothingEnabled = false;
    const sx = (x) => (x - s.cam) * PX,
      sy = (y) => TOP + y * PY;
    g.clearRect(0, 0, W, H);
    g.drawImage(crowd, 0, 0);
    g.drawImage(turf, 0, 0);
    // Alternating mowing strips remain anchored to the field while the camera pans.
    g.save();
    g.beginPath();
    g.rect(0, TOP, W, BOTTOM - TOP);
    g.clip();
    for (let i = -10; i < 110; i += 5) {
      if (i % 10 === 0) paint(g, sx(i), TOP, PX * 5, BOTTOM - TOP, "#123e251a");
    }
    for (const end of [-10, 100]) {
      const col = s.colors[end === 100 ? 1 - s.pos : s.pos];
      paint(g, sx(end), TOP, PX * 10, BOTTOM - TOP, shade(col, 0.55));
      for (let y = TOP; y < BOTTOM; y += 14)
        paint(g, sx(end), y, PX * 10, 1, "#ffffff07");
      g.save();
      g.translate(sx(end + 5), sy(26.65));
      g.rotate(-Math.PI / 2);
      text(
        g,
        s.names[end === 100 ? 1 - s.pos : s.pos].toUpperCase(),
        0,
        11,
        36,
        "#f4edd2bb",
      );
      g.restore();
    }
    // Midfield crest, hash marks, yard numbers, and the painted boundary.
    g.save();
    g.translate(sx(50), sy(26.65));
    g.globalAlpha = 0.21;
    g.beginPath();
    g.moveTo(-45, -47);
    g.lineTo(45, -47);
    g.lineTo(45, 20);
    g.lineTo(0, 51);
    g.lineTo(-45, 20);
    g.closePath();
    g.fillStyle = "#f8eed6";
    g.fill();
    text(g, "RR", 0, 14, 43, "#16432b");
    g.restore();
    for (let x = 0; x <= 100; x += 5) {
      stroke(
        g,
        [
          [sx(x), TOP],
          [sx(x), BOTTOM],
        ],
        x % 10 === 0 ? "#e7f0d5bb" : "#cfe2c177",
        x % 10 === 0 ? 2 : 1,
      );
      if (x && x < 100 && x % 10 === 0) {
        text(g, String(Math.min(x, 100 - x)), sx(x), TOP + 59, 27, "#e5edd2cc");
        g.save();
        g.translate(sx(x), BOTTOM - 42);
        g.rotate(Math.PI);
        text(g, String(Math.min(x, 100 - x)), 0, 10, 27, "#e5edd2cc");
        g.restore();
      }
    }
    for (let x = 1; x < 100; x++)
      for (const y of [20, 33.3]) paint(g, sx(x), sy(y) - 3, 2, 7, "#dce9ceaa");
    g.restore();
    paint(g, 0, TOP - 4, W, 4, "#e4ead1");
    paint(g, 0, BOTTOM, W, 4, "#e4ead1");
    for (let i = -10; i <= 110; i += 10) {
      paint(g, sx(i) - 2, TOP - 8, 5, 8, "#f58d48");
      paint(g, sx(i) - 2, BOTTOM, 5, 8, "#f58d48");
    }
    if (s.offense.length) {
      stroke(
        g,
        [
          [sx(s.los), TOP],
          [sx(s.los), BOTTOM],
        ],
        "#87d5ffb0",
        2,
      );
      stroke(
        g,
        [
          [sx(s.line), TOP],
          [sx(s.line), BOTTOM],
        ],
        "#ffdb55",
        2.5,
        [8, 5],
      );
      paint(g, sx(s.line) - 13, TOP - 16, 26, 13, "#ffc85b");
      text(g, "1ST", sx(s.line), TOP - 6, 8, "#263a30");
      if (s.mode === "ready") drawRoutes(g, s.receivers, sx, sy, 0.86);
      const entities = [
        ...s.offense.map((p) => ({ p, col: s.colors[s.pos] })),
        ...s.defense.map((p) => ({ p, col: s.colors[1 - s.pos] })),
      ].sort((a, b) => a.p.y - b.p.y);
      for (const { p, col } of entities) {
        const px = (p.prevX ?? p.x) + (p.x - (p.prevX ?? p.x)) * alpha,
          py = (p.prevY ?? p.y) + (p.y - (p.prevY ?? p.y)) * alpha;
        sprite(g, p, col, sx(px), sy(py), time, p === s.carrier);
      }
      if (s.mode === "ready")
        for (const p of s.receivers) {
          const x = sx(p.x),
            y = sy(p.y) - 40;
          paint(g, x - 11, y - 7, 22, 14, "#0c2632df");
          text(g, String(p.number), x, y + 3, 9, p.color);
        }
      if (s.mode === "ready" && s.rb) {
        g.strokeStyle = "#a4e5a1";
        g.lineWidth = 2;
        g.setLineDash([3, 3]);
        g.beginPath();
        g.ellipse(sx(s.rb.x), sy(s.rb.y) + 10, 15, 6, 0, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
    }
    if (s.flight) {
      const f = s.flight,
        t = clamp(f.t / f.duration, 0, 1),
        bx = sx(s.ball.x),
        by = sy(s.ball.y),
        height = Math.sin(Math.PI * t) * f.arc;
      ellipse(g, bx, by + 4, 5 + height * 0.035, 2, "#0c2c2366");
      g.save();
      g.translate(bx, by - height - 9);
      g.rotate(time * 14);
      paint(g, -6, -3, 12, 6, "#5c321e");
      paint(g, -4, -4, 8, 7, "#9b5e32");
      paint(g, -2, -2, 4, 1, "#fff3d0");
      paint(g, -1, -3, 1, 4, "#fff3d0");
      g.restore();
      g.strokeStyle = "#f9e7ab66";
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(sx(f.tx), sy(f.ty), 11, 5, 0, 0, Math.PI * 2);
      g.stroke();
    }
    if (s.drag && s.carrier === s.qb && !s.qb.running && s.aim) {
      const a = s.aim,
        arc = s.passType === "bullet" ? 16 : Math.min(64, 30 + a.yards * 0.85);
      for (let i = 1; i <= 23; i++) {
        let t = i / 23,
          x = sx(s.qb.x + (a.x - s.qb.x) * t),
          y = sy(s.qb.y + (a.y - s.qb.y) * t) - Math.sin(Math.PI * t) * arc - 9;
        ellipse(g, x, y, 2.3, 2.3, i > 18 ? "#ffd26a" : "#fff1c8");
      }
      g.strokeStyle = "#ffe48b";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(sx(a.x), sy(a.y), 13, 6, 0, 0, Math.PI * 2);
      g.stroke();
      stroke(
        g,
        [
          [sx(a.x) - 19, sy(a.y)],
          [sx(a.x) + 19, sy(a.y)],
        ],
        "#ffe48b88",
      );
      text(
        g,
        `${s.passType === "bullet" ? "BULLET" : "ARC"} · ${Math.round(a.yards)} YD`,
        sx(a.x),
        sy(a.y) + 22,
        10,
        "#fff0ba",
      );
    }
    for (const fx of s.effects) {
      let life = fx.life / fx.maxLife;
      g.globalAlpha = clamp(life, 0, 1);
      paint(g, sx(fx.x), sy(fx.y) - fx.z, fx.size, fx.size, fx.color);
      g.globalAlpha = 1;
    }
    if (s.flashTime > 0) {
      const width = Math.max(210, s.flash.length * 22);
      paint(g, W / 2 - width / 2, 224, width, 62, "#0d2030ea");
      paint(g, W / 2 - width / 2, 224, 4, 62, "#f5c45c");
      text(g, s.flash, W / 2, 264, 29, "#ffdb81");
    }
    if (s.mode === "ready") {
      text(g, s.play.name.toUpperCase(), W / 2, 552, 17, "#e2dac1");
      text(g, s.formationName.toUpperCase(), W / 2, 569, 9, "#81a0a8");
    }
  }
  function mini(canvas, play, flipped) {
    const g = canvas.getContext("2d");
    const bw = canvas.width,
      bh = canvas.height;
    g.clearRect(0, 0, bw, bh);
    g.fillStyle = "#0e2031";
    g.fillRect(0, 0, bw, bh);
    g.strokeStyle = "#274356";
    g.lineWidth = 1;
    for (let x = 20; x < bw; x += 32)
      stroke(
        g,
        [
          [x, 0],
          [x, bh],
        ],
        "#274356",
        1,
      );
    const players = RivalsPlaybook.build(play, 0, flipped);
    drawRoutes(
      g,
      players,
      (x) => 20 + (x / 47) * (bw - 27),
      (y) => 6 + (y / 53.3) * (bh - 12),
      0.9,
    );
  }
  function cover(canvas) {
    const g = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height;
    g.imageSmoothingEnabled = false;
    paint(g, 0, 0, w, h, "#0c1e2f");
    // A compact nighttime stadium illustration with angled yard lines.
    for (let r = 0; r < 7; r++)
      for (let x = 0; x < w; x += 9) {
        const c = ["#5e7884", "#ad9773", "#897355", "#749690", "#37586b"][
          Math.floor(rand() * 5)
        ];
        paint(g, x + rand() * 2, 70 + r * 7, 4, 4, c);
      }
    paint(g, 0, 121, w, 18, "#233d4b");
    text(g, "RIVALS FIELD", w / 2, 134, 10, "#dfc68f");
    g.save();
    g.beginPath();
    g.moveTo(-80, 156);
    g.lineTo(w + 70, 156);
    g.lineTo(w + 150, 410);
    g.lineTo(-160, 410);
    g.closePath();
    g.clip();
    paint(g, 0, 156, w, 270, "#376c48");
    for (let i = -1; i < 12; i++) {
      g.fillStyle = i % 2 ? "#417f54" : "#3c774e";
      g.beginPath();
      g.moveTo(i * 75 - 100, 156);
      g.lineTo(i * 75 - 28, 156);
      g.lineTo(i * 93 - 62, 420);
      g.lineTo(i * 93 - 150, 420);
      g.closePath();
      g.fill();
      stroke(
        g,
        [
          [i * 75 - 28, 156],
          [i * 93 - 62, 420],
        ],
        "#c4d2b6aa",
        1.5,
      );
    }
    stroke(
      g,
      [
        [0, 157],
        [w, 157],
      ],
      "#d9e2bf",
      4,
    );
    stroke(
      g,
      [
        [0, 405],
        [w, 405],
      ],
      "#d9e2bf",
      4,
    );
    for (let i = 0; i < 30; i++) paint(g, i * 28, 252, 2, 6, "#cfdfbd99");
    g.restore();
    const fake = [
      { x: 170, y: 260, col: "#4e9de8", n: 11 },
      { x: 277, y: 218, col: "#4e9de8", n: 18 },
      { x: 356, y: 321, col: "#4e9de8", n: 81 },
      { x: 210, y: 287, col: "#e5744f", n: 24 },
      { x: 321, y: 202, col: "#e5744f", n: 31 },
      { x: 400, y: 335, col: "#e5744f", n: 27 },
    ];
    for (const p of fake) {
      g.save();
      g.translate(p.x, p.y);
      g.scale(1.4, 1.4);
      sprite(
        g,
        { vx: 5, number: p.n, type: "WR", anim: p.x },
        p.col,
        0,
        0,
        0,
        p.n === 11,
      );
      g.restore();
    }
    for (const x of [48, w - 52]) {
      paint(g, x, 18, 3, 95, "#507181");
      paint(g, x - 29, 18, 61, 5, "#4c6877");
      for (let i = 0; i < 5; i++) {
        paint(g, x - 26 + i * 12, 10, 9, 8, "#f2e3b5");
        paint(g, x - 26 + i * 12, 20, 9, 8, "#dce6c7");
      }
      const glow = g.createRadialGradient(x, 28, 0, x, 28, 150);
      glow.addColorStop(0, "#f8ecb528");
      glow.addColorStop(1, "#f8ecb500");
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);
    }
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#08142322");
    grad.addColorStop(0.75, "#08142300");
    grad.addColorStop(1, "#081423dd");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.setLineDash([7, 6]);
    stroke(
      g,
      [
        [175, 250],
        [260, 246],
        [300, 210],
      ],
      "#f8d481",
      3,
      [7, 6],
    );
    arrow(g, 300, 210, -0.7, "#f8d481", 12);
  }
  window.RivalsStadium = { draw, mini, cover, W, H, TOP, BOTTOM, PX, PY };
})();
