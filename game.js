/* Retro Rivals. Original pass-and-play arcade football engine. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const { plays, formations, build } = RivalsPlaybook;
  const art = RivalsStadium,
    canvas = $("field");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const ord = (n) => ["", "1ST", "2ND", "3RD", "4TH"][n] || "OT";
  const CLOCK_RATE = 1.5,
    SAVE = "retro-rivals-stadium-v4";
  const palette = [
    "#2877d7",
    "#d9403b",
    "#278d49",
    "#e8ba2d",
    "#7839ae",
    "#e7e8ec",
    "#26395e",
    "#ee782b",
  ];
  const s = {
    mode: "setup",
    names: ["Player 1", "Player 2"],
    colors: [palette[0], palette[1]],
    scores: [0, 0],
    pos: 0,
    q: 1,
    clock: 120,
    length: 120,
    difficulty: 1,
    los: 25,
    line: 35,
    down: 1,
    play: plays[0],
    formationName: "",
    flip: false,
    choices: [],
    offense: [],
    defense: [],
    receivers: [],
    qb: null,
    rb: null,
    carrier: null,
    ball: null,
    flight: null,
    drag: null,
    aim: null,
    passType: "arc",
    elapsed: 0,
    cam: 10,
    runY: 26.65,
    grace: 0,
    juke: 0,
    cooldown: 0,
    stamina: 1,
    dive: 0,
    hesitate: 0,
    conv: false,
    ot: false,
    otDrives: 0,
    opening: 0,
    period: null,
    deadTime: 0,
    afterDead: null,
    flash: "",
    flashTime: 0,
    effects: [],
    kick: null,
    drivePlays: 0,
    driveYards: 0,
    stats: [
      { pass: 0, complete: 0, yards: 0 },
      { pass: 0, complete: 0, yards: 0 },
    ],
  };
  let soundOn = false,
    audio = null,
    animTime = 0,
    lastFrame = 0,
    accumulator = 0,
    hudTimer = 0,
    helpResume = null,
    resumeAction = null;
  function sound(kind) {
    if (!soundOn) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime;
      osc.type = "triangle";
      const notes = {
        snap: [180, 85, 0.08],
        catch: [550, 850, 0.12],
        juke: [320, 600, 0.07],
        whistle: [950, 1100, 0.16],
        score: [420, 840, 0.4],
        click: [260, 320, 0.04],
      };
      const [a, b, d] = notes[kind] || notes.click;
      osc.frequency.setValueAtTime(a, t);
      osc.frequency.exponentialRampToValueAtTime(b, t + d);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + d);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t);
      osc.stop(t + d);
    } catch {}
  }
  function swatches() {
    for (let i = 0; i < 2; i++) {
      const el = $("c" + i);
      el.replaceChildren();
      palette.forEach((color, j) => {
        const b = document.createElement("button");
        b.style.background = color;
        b.className = color === s.colors[i] ? "selected" : "";
        b.setAttribute("aria-label", `Team ${i + 1} color ${j + 1}`);
        b.setAttribute("aria-pressed", String(color === s.colors[i]));
        b.onclick = () => {
          s.colors[i] = color;
          swatches();
          sound("click");
        };
        el.append(b);
      });
    }
  }
  function downText() {
    return s.conv
      ? "2-POINT TRY"
      : `${ord(s.down)} & ${s.line >= 100 ? "GOAL" : Math.max(1, Math.ceil(s.line - s.los))}`;
  }
  function spotText() {
    return s.los === 50
      ? "MIDFIELD"
      : `${s.los < 50 ? "OWN" : "OPP"} ${Math.round(s.los < 50 ? s.los : 100 - s.los)}`;
  }
  function updateHUD() {
    for (let i = 0; i < 2; i++) {
      $("team" + i).textContent = s.names[i];
      $("score" + i).textContent = s.scores[i];
      $("pos" + i).textContent = s.pos === i ? "● POSSESSION" : "";
      $("badge" + i).textContent = /^Player [12]$/.test(s.names[i])
        ? `P${i + 1}`
        : s.names[i]
            .replace(/[^a-z0-9]/gi, "")
            .slice(0, 2)
            .toUpperCase() || "RR";
      $("badge" + i).parentElement.style.setProperty("--team", s.colors[i]);
    }
    $("quarter").textContent = s.ot ? "OVERTIME" : `${ord(s.q)} QUARTER`;
    let time = Math.max(0, Math.ceil(s.clock));
    $("clock").textContent = s.ot
      ? "OT"
      : `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
    $("down").textContent = downText();
    $("detail").textContent = `${spotText()} · ${s.play.name}`;
    $("driveStats").textContent =
      `${s.drivePlays} PLAYS / ${Math.round(s.driveYards)} YD`;
    $("broadcast").textContent =
      `RIVALS FIELD · ${s.mode === "ready" ? "PRE-SNAP" : s.mode === "live" ? "LIVE" : "GAMEDAY"}`;
    $("ready").hidden = s.mode !== "ready";
    $("live").hidden = s.mode !== "live";
    $("fg").disabled = s.conv || s.los < 45;
    $("punt").disabled = s.conv;
    const pocket = s.carrier === s.qb && !s.qb?.running;
    $("run").textContent = s.flight
      ? "IN FLIGHT"
      : pocket
        ? "HANDOFF"
        : "DIVE →";
    $("run").disabled = !!s.flight || s.dive > 0;
    $("throwType").textContent =
      s.passType === "bullet" ? "BULLET PASS" : "HIGH PASS";
    $("throwType").disabled = !pocket;
    $("liveLabel").textContent = s.flight
      ? "LEAD THE RECEIVER"
      : pocket
        ? "PASS OR RUN"
        : "MAKE THEM MISS";
    $("hint").textContent = s.flight
      ? "Follow the ball. Get ready to run after the catch."
      : pocket
        ? "Pull back to pass. Tap the blue circle to run."
        : "Swipe up / down to dodge. Forward to dive. Back to slow down.";
    $("playDescription").textContent = s.play.read;
    $("flip").classList.toggle("active", s.flip);
    $("flip").setAttribute("aria-pressed", String(s.flip));
    $("pause").disabled = [
      "setup",
      "handoff",
      "final",
      "conversion",
      "kick",
      "period",
      "pause",
    ].includes(s.mode);
  }
  function save() {
    if (!["ready", "handoff", "conversion", "period"].includes(s.mode)) return;
    try {
      const keys = [
        "names",
        "colors",
        "scores",
        "pos",
        "q",
        "clock",
        "length",
        "difficulty",
        "los",
        "line",
        "down",
        "flip",
        "conv",
        "ot",
        "otDrives",
        "opening",
        "period",
        "drivePlays",
        "driveYards",
        "stats",
        "mode",
      ];
      const data = { playId: s.play.id };
      keys.forEach((k) => (data[k] = s[k]));
      localStorage.setItem(SAVE, JSON.stringify(data));
    } catch {}
  }
  function readSave() {
    try {
      const current = JSON.parse(localStorage.getItem(SAVE));
      if (current) return current;
      const legacy = JSON.parse(localStorage.getItem("retro-rivals-save-v1"));
      if (!legacy) return null;
      return {
        ...legacy,
        playId: plays[0].id,
        opening: legacy.pos,
        drivePlays: 0,
        driveYards: 0,
        stats: [
          { pass: 0, complete: 0, yards: 0 },
          { pass: 0, complete: 0, yards: 0 },
        ],
      };
    } catch {
      return null;
    }
  }
  function clearSave() {
    try {
      localStorage.removeItem(SAVE);
      localStorage.removeItem("retro-rivals-save-v1");
    } catch {}
  }
  function restore() {
    let old = readSave();
    if (!old) return;
    const mode = old.mode;
    for (const key of [
      "names",
      "colors",
      "scores",
      "pos",
      "q",
      "clock",
      "length",
      "difficulty",
      "los",
      "line",
      "down",
      "flip",
      "conv",
      "ot",
      "otDrives",
      "opening",
      "period",
      "drivePlays",
      "driveYards",
      "stats",
    ])
      if (old[key] !== undefined) s[key] = old[key];
    s.play = plays.find((p) => p.id === old.playId) || plays[0];
    showGame();
    if (mode === "period" && s.period) showPeriod();
    else if (mode === "handoff")
      handoff("The game is right where you left it.", s.los);
    else if (mode === "conversion") showConversion();
    else prepare(false);
  }
  function showGame() {
    $("setup").hidden = true;
    $("game").hidden = false;
  }
  function overlay(kicker, title, body, buttons) {
    const box = $("overlayContent");
    box.replaceChildren();
    for (const [tag, cls, txt] of [
      ["span", "eyebrow", kicker],
      ["h2", "", title],
      ["p", "", body],
    ]) {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = txt;
      box.append(el);
    }
    buttons.forEach((b, i) => {
      const el = document.createElement("button");
      el.className = i === 0 ? "primary" : "secondary";
      el.textContent = b.label;
      el.onclick = b.fn;
      box.append(el);
    });
    $("overlay").hidden = false;
  }
  function hideOverlay() {
    $("overlay").hidden = true;
  }
  function announce(label, time = 0.9) {
    s.flash = label;
    s.flashTime = time;
  }
  function start() {
    s.names = [
      $("n0").value.trim() || "Player 1",
      $("n1").value.trim() || "Player 2",
    ];
    s.scores = [0, 0];
    s.pos = Math.random() < 0.5 ? 0 : 1;
    s.opening = s.pos;
    s.q = 1;
    s.length = +$("duration").value;
    s.clock = s.length;
    s.difficulty = +$("difficulty").value;
    s.ot = false;
    s.otDrives = 0;
    s.period = null;
    resumeAction = null;
    helpResume = null;
    s.conv = false;
    s.flip = false;
    s.stats = [
      { pass: 0, complete: 0, yards: 0 },
      { pass: 0, complete: 0, yards: 0 },
    ];
    s.play = plays[0];
    s.effects = [];
    s.flashTime = 0;
    showGame();
    sound("click");
    handoff(`Coin toss. ${s.names[s.pos]} receives the opening kickoff.`, 25);
  }
  function entity(x, y, type, extra = {}) {
    return {
      x,
      y,
      prevX: x,
      prevY: y,
      baseX: x,
      baseY: y,
      vx: 0,
      vy: 0,
      type,
      number: 0,
      anim: Math.random() * 6,
      stumble: 0,
      catchPose: 0,
      ...extra,
    };
  }
  function prepare(deal = true) {
    hideOverlay();
    s.los = clamp(Math.round(s.los), 1, 99);
    s.line = clamp(Math.round(s.line), s.los, 100);
    s.mode = "ready";
    s.elapsed = 0;
    s.flight = null;
    s.drag = null;
    s.aim = null;
    s.grace = 0;
    s.juke = 0;
    s.cooldown = 0;
    s.dive = 0;
    s.hesitate = 0;
    s.stamina = 1;
    s.passType = "arc";
    s.effects = [];
    if (deal) {
      const passPlays = plays.filter((p) => p.type !== "run"),
        short = passPlays.filter((p) => /SHORT|QUICK/.test(p.tag)),
        deep = passPlays.filter((p) => !/SHORT|QUICK/.test(p.tag));
      s.choices = [
        pick(short),
        pick(deep),
        pick(plays.filter((p) => p.type === "run")),
      ];
      s.play = s.choices[0];
    }
    if (!s.choices.length) s.choices = [s.play, plays[5], plays[13]];
    s.formationName =
      formations[s.play.formation].name + (s.flip ? " · FLIPPED" : "");
    const drop = s.play.formation === "tight" ? 2.6 : 4.1;
    s.qb = entity(s.los - drop, 26.65, "QB", { number: 7 });
    s.receivers = build(s.play, s.los, s.flip).map((r, i) =>
      entity(r.x, r.y, i === 4 ? "RB" : i === 2 ? "TE" : "WR", {
        ...r,
        routeIndex: 0,
        routeDone: false,
        routeSpeed: i === 2 ? 7.6 : i === 4 ? 8.1 : 8.8,
        broken: 0,
      }),
    );
    s.rb = s.receivers[4];
    s.offense = [s.qb, ...s.receivers];
    for (let i = 0; i < 5; i++)
      s.offense.push(
        entity(s.los - 0.6, 21.8 + i * 2.45, "OL", {
          number: 62 + i,
          block: i,
        }),
      );
    s.defense = [];
    const scheme = pick(["man", "zone", "man", "zone", "blitz"]);
    s.scheme = scheme;
    for (let i = 0; i < 4; i++)
      s.defense.push(
        entity(s.los + 1.4, 20.8 + i * 3.7, "DL", {
          number: 90 + i,
          rushAt: 2.35 + Math.random() * 0.8 - s.difficulty * 0.25,
          block: s.offense[6 + i],
          reaction: 0,
        }),
      );
    for (let i = 0; i < 5; i++) {
      const r = s.receivers[i];
      s.defense.push(
        entity(
          Math.min(103, s.los + (i === 4 ? 7 : 4.5 + Math.random() * 2)),
          clamp(r.y + (r.y < 26 ? 2 : -2), 3, 50),
          "DB",
          {
            number: 24 + i,
            mark: r,
            reaction: 0.4 + Math.random() * 0.3 - s.difficulty * 0.06,
            zoneX: s.los + 10 + (i % 2) * 7,
            zoneY: 5 + i * 10.6,
          },
        ),
      );
    }
    s.defense.push(
      entity(Math.min(105, s.los + 18), 17, "S", {
        number: 31,
        zoneX: s.los + 20,
        zoneY: 16,
        reaction: 0.55,
      }),
    );
    s.defense.push(
      entity(Math.min(105, s.los + 18), 38, "S", {
        number: 33,
        zoneX: s.los + 20,
        zoneY: 38,
        reaction: 0.65,
      }),
    );
    s.carrier = s.qb;
    s.ball = { x: s.qb.x, y: s.qb.y };
    s.cam = clamp(s.los - 16, -12, cameraLimit());
    s.runY = s.qb.y;
    $("status").textContent = "CALL YOUR PLAY";
    renderCards();
    updateHUD();
    save();
  }
  function selectPlay(play) {
    if (s.mode !== "ready") return;
    s.play = play;
    if (!s.choices.includes(play))
      s.choices = [play, ...s.choices.filter((p) => p !== play).slice(0, 2)];
    prepare(false);
    sound("click");
  }
  function playCard(play) {
    const b = document.createElement("button");
    b.className = "play-card" + (play === s.play ? " selected" : "");
    b.setAttribute(
      "aria-label",
      `${play.name}, ${formations[play.formation].name}, ${play.tag}`,
    );
    b.setAttribute("aria-pressed", String(play === s.play));
    for (const [cls, txt] of [
      ["play-meta", formations[play.formation].name],
      ["play-name", play.name],
      ["play-kind", play.tag],
    ]) {
      const el = document.createElement("span");
      el.className = cls;
      el.textContent = txt;
      b.append(el);
    }
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 130;
    c.setAttribute("aria-hidden", "true");
    b.append(c);
    art.mini(c, play, s.flip);
    b.onclick = () => {
      selectPlay(play);
      $("playbookDialog").close();
    };
    return b;
  }
  function renderCards() {
    $("playCards").replaceChildren(...s.choices.map(playCard));
  }
  function openPlaybook() {
    if (s.mode !== "ready") return;
    $("allPlays").replaceChildren(...plays.map(playCard));
    $("playbookDialog").showModal();
  }
  function snap() {
    if (s.mode !== "ready") return;
    hideOverlay();
    s.mode = "live";
    s.elapsed = 0;
    s.qb.running = false;
    s.drivePlays++;
    $("status").textContent = s.play.type === "run" ? "RUN PLAY" : "LIVE PLAY";
    sound("snap");
    updateHUD();
    canvas.focus({ preventScroll: true });
  }
  function handoff(reason, spot) {
    s.los = clamp(Math.round(spot), 1, 99);
    s.line = Math.min(100, s.los + 10);
    s.down = 1;
    s.conv = false;
    s.mode = "handoff";
    s.offense = [];
    s.defense = [];
    s.receivers = [];
    s.qb = null;
    s.carrier = null;
    s.ball = null;
    s.flight = null;
    s.drag = null;
    s.aim = null;
    s.cam = clamp(s.los - 16, -12, cameraLimit());
    s.drivePlays = 0;
    s.driveYards = 0;
    updateHUD();
    save();
    $("status").textContent = "POSSESSION CHANGE";
    overlay(
      "NEXT DRIVE",
      "Pass the phone.",
      `${reason} ${s.names[s.pos]}, you’re on offense.`,
      [{ label: `${s.names[s.pos]} · START DRIVE`, fn: () => prepare(true) }],
    );
  }
  function continueGame(next) {
    if (next.type === "drive") handoff(next.reason, next.spot);
    else prepare(true);
  }
  function finishPeriod() {
    const period = s.period;
    s.period = null;
    if (period.kind === "halftime") handoff("The second half is underway.", 25);
    else if (period.kind === "overtime")
      handoff("Overtime. Make this drive count.", 25);
    else continueGame(period.next);
  }
  function showPeriod() {
    s.mode = "period";
    const kind = s.period.kind;
    overlay(
      kind === "halftime"
        ? "HALFTIME"
        : kind === "overtime"
          ? "ALL SQUARE"
          : "END OF QUARTER",
      kind === "halftime"
        ? "Switch ends. Settle scores."
        : kind === "overtime"
          ? "Overtime."
          : `${ord(s.q)} quarter`,
      kind === "halftime"
        ? `${s.names[s.pos]} receives the second-half kickoff.`
        : kind === "overtime"
          ? "Each team gets a possession. Keep trading drives until someone breaks the tie."
          : `${s.names[0]} ${s.scores[0]} — ${s.scores[1]} ${s.names[1]}`,
      [
        {
          label:
            kind === "halftime"
              ? "START SECOND HALF"
              : kind === "overtime"
                ? "START OVERTIME"
                : "KEEP IT GOING",
          fn: finishPeriod,
        },
      ],
    );
    updateHUD();
    save();
  }
  function nextPeriod(next) {
    if (s.clock > 0 || s.ot) {
      continueGame(next);
      return;
    }
    if (s.q < 4) {
      s.q++;
      s.clock = s.length;
      if (s.q === 3) {
        s.pos = 1 - s.opening;
        s.conv = false;
        s.period = { kind: "halftime" };
        showPeriod();
        return;
      }
      s.period = { kind: "quarter", next };
      showPeriod();
      return;
    }
    if (s.scores[0] === s.scores[1]) {
      s.ot = true;
      s.otDrives = 0;
      s.period = { kind: "overtime" };
      showPeriod();
    } else finishGame();
  }
  function switchPoss(reason, spot) {
    s.pos = 1 - s.pos;
    if (s.ot) {
      s.otDrives++;
      if (s.otDrives >= 2 && s.scores[0] !== s.scores[1]) {
        finishGame();
        return;
      }
      if (s.otDrives >= 2) s.otDrives = 0;
    }
    nextPeriod({ type: "drive", reason, spot });
  }
  function finishGame() {
    s.mode = "final";
    s.drag = null;
    clearSave();
    updateHUD();
    $("status").textContent = "FINAL";
    const winner = s.scores[0] > s.scores[1] ? 0 : 1;
    overlay(
      "FINAL WHISTLE",
      `${s.names[winner]} wins.`,
      `${s.names[0]} ${s.scores[0]} — ${s.scores[1]} ${s.names[1]}. Run it back?`,
      [
        { label: "REMATCH", fn: start },
        { label: "CHANGE TEAMS", fn: reset },
      ],
    );
    sound("score");
  }
  function dead(label, fn) {
    s.mode = "dead";
    s.deadTime = 1.1;
    s.afterDead = fn;
    s.drag = null;
    s.aim = null;
    s.flight = null;
    announce(label, 1.05);
    $("status").textContent = label;
    updateHUD();
    sound(label.includes("TOUCHDOWN") ? "score" : "whistle");
  }
  function showConversion() {
    s.mode = "conversion";
    updateHUD();
    save();
    overlay(
      "SIX ON THE BOARD",
      "Touchdown!",
      `${s.names[s.pos]} scores. Kick the extra point or go for two.`,
      [
        { label: "KICK · 1 POINT", fn: () => beginKick("extra") },
        {
          label: "GO FOR TWO",
          fn: () => {
            s.conv = true;
            s.los = 98;
            s.line = 100;
            s.down = 1;
            prepare(true);
          },
        },
      ],
    );
  }
  function conversionResult(points) {
    s.scores[s.pos] += points;
    s.conv = false;
    switchPoss(
      points
        ? `${points === 2 ? "Two-point conversion" : "Extra point"} is good!`
        : "The conversion is stopped.",
      25,
    );
  }
  function endPlay(kind, spot) {
    if (s.mode !== "live") return;
    spot = clamp(spot, 0, 100);
    const oldLos = s.los;
    if (kind === "td") {
      dead("TOUCHDOWN!", () => {
        if (s.conv) conversionResult(2);
        else {
          s.scores[s.pos] += 6;
          s.conv = true;
          showConversion();
        }
      });
      return;
    }
    if (s.conv) {
      dead("NO GOOD", () => conversionResult(0));
      return;
    }
    if (kind === "interception" || kind === "fumble") {
      dead(kind === "fumble" ? "FUMBLE!" : "INTERCEPTED!", () =>
        switchPoss(
          kind === "fumble"
            ? "Fumble. The defense recovers."
            : "The defense takes it away.",
          spot >= 100 ? 20 : 100 - spot,
        ),
      );
      return;
    }
    if (kind === "safety") {
      s.scores[1 - s.pos] += 2;
      dead("SAFETY!", () => switchPoss("Two points for the defense.", 35));
      return;
    }
    let label;
    if (kind === "incomplete") {
      s.down++;
      label = "INCOMPLETE";
    } else {
      s.los = clamp(Math.round(spot), 1, 99);
      const gain = s.los - oldLos;
      s.driveYards += gain;
      s.stats[s.pos].yards += gain;
      if (s.los >= s.line - 0.03) {
        s.down = 1;
        s.line = Math.min(100, s.los + 10);
        label = "FIRST DOWN!";
      } else {
        s.down++;
        label =
          kind === "sack"
            ? "SACK!"
            : kind === "out"
              ? `OUT OF BOUNDS · ${Math.round(gain)} YD`
              : kind === "dive"
                ? `DIVE · ${Math.round(gain)} YD`
                : `${gain >= 0 ? "+" : ""}${Math.round(gain)} YARDS`;
      }
    }
    if (s.down > 4) {
      dead("TURNOVER ON DOWNS", () =>
        switchPoss("Four downs. No more chances.", 100 - s.los),
      );
      return;
    }
    if (!s.ot && kind !== "incomplete" && kind !== "out")
      s.clock = Math.max(0, s.clock - 4);
    dead(label, () => nextPeriod({ type: "play" }));
  }
  function aim(vx, vy) {
    let dx = (vx / art.PX) * 2.65,
      dy = (vy / art.PY) * 2.65,
      len = Math.hypot(dx, dy);
    if (len > 46) {
      dx *= 46 / len;
      dy *= 46 / len;
    }
    return { x: s.qb.x + dx, y: s.qb.y + dy, yards: Math.hypot(dx, dy) };
  }
  function throwBall(vx, vy) {
    if (
      s.mode !== "live" ||
      s.carrier !== s.qb ||
      s.qb.running ||
      s.flight ||
      Math.hypot(vx, vy) < 12
    )
      return;
    const a = aim(vx, vy);
    if (a.x < s.qb.x - 1.5) {
      scramble();
      return;
    }
    const bullet = s.passType === "bullet";
    s.flight = {
      sx: s.qb.x,
      sy: s.qb.y,
      tx: clamp(a.x, -9, 109),
      ty: a.y,
      t: 0,
      duration: clamp(0.26 + a.yards / (bullet ? 43 : 31), 0.3, 1.85),
      arc: bullet ? 12 : Math.min(84, 34 + a.yards * 1.05),
      bullet,
      claimed: false,
    };
    s.stats[s.pos].pass++;
    s.carrier = null;
    s.qb.throwPose = 0.25;
    updateHUD();
    sound("snap");
  }
  function takeBall(p) {
    s.carrier = p;
    p.running = true;
    s.runY = p.y;
    s.ball = { x: p.x, y: p.y };
    s.grace = 0.22;
    s.stamina = 1;
    updateHUD();
  }
  function handoffRB() {
    if (s.mode !== "live" || s.flight || s.carrier !== s.qb || s.qb.running)
      return;
    takeBall(s.rb);
    s.rb.x = s.qb.x + 0.8;
    s.rb.y = s.qb.y + 1;
    s.rb.prevX = s.rb.x;
    s.rb.prevY = s.rb.y;
    s.rb.routeIndex = 0;
    s.rb.designed = s.play.type === "run";
    s.runY = s.rb.y;
    s.grace = 0.24;
    announce("HANDOFF", 0.45);
  }
  function scramble() {
    if (s.mode !== "live" || s.flight || s.carrier !== s.qb) return;
    s.qb.running = true;
    s.runY = s.qb.y;
    s.grace = 0.13;
    updateHUD();
  }
  function runAction() {
    if (s.mode !== "live" || s.flight || !s.carrier) return;
    if (s.carrier === s.qb && !s.qb.running) handoffRB();
    else dive();
  }
  function juke(dir) {
    if (
      s.mode !== "live" ||
      s.flight ||
      !s.carrier ||
      s.cooldown > 0 ||
      s.dive > 0
    )
      return;
    if (s.carrier === s.qb && !s.qb.running) scramble();
    s.carrier.designed = false;
    s.runY = s.carrier.y + dir * 5.7;
    s.juke = 0.25;
    s.cooldown = 0.36;
    s.grace = 0.21;
    s.stamina = Math.max(0.35, s.stamina - 0.08);
    sound("juke");
  }
  function hesitate() {
    if (s.mode !== "live" || !s.carrier || s.flight || s.dive) return;
    if (s.carrier === s.qb && !s.qb.running) scramble();
    s.hesitate = 0.32;
  }
  function dive() {
    if (s.mode !== "live" || !s.carrier || s.flight || s.dive > 0) return;
    s.carrier.designed = false;
    s.carrier.diving = true;
    s.dive = 0.36;
    s.grace = 0.37;
    s.runY = s.carrier.y;
    s.cooldown = 0.5;
  }
  function move(p, x, y, speed, dt, response = 12) {
    const dx = x - p.x,
      dy = y - p.y,
      d = Math.hypot(dx, dy),
      desiredX = d > 0.03 ? (dx / d) * speed : 0,
      desiredY = d > 0.03 ? (dy / d) * speed : 0,
      blend = 1 - Math.exp(-response * dt);
    p.vx += (desiredX - p.vx) * blend;
    p.vy += (desiredY - p.vy) * blend;
    if (d < speed * dt * 1.1) {
      p.x = x;
      p.y = y;
      p.vx *= 0.5;
      p.vy *= 0.5;
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.anim += Math.hypot(p.vx, p.vy) * dt * 1.45;
  }
  function route(p, dt) {
    const point = p.points[p.routeIndex];
    if (!point) return;
    move(p, point.x, point.y, p.routeSpeed, dt, 16);
    if (distance(p, point) < 0.65) {
      if (p.routeIndex < p.points.length - 1) p.routeIndex++;
      else {
        p.routeDone = true;
        p.vx *= 0.8;
        p.vy *= 0.8;
      }
    }
  }
  function emit(p, color, count = 8) {
    for (let i = 0; i < count; i++)
      s.effects.push({
        x: p.x,
        y: p.y,
        z: 2 + Math.random() * 12,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 4,
        vz: 10 + Math.random() * 14,
        life: 0.45,
        maxLife: 0.45,
        size: 2 + Math.random() * 2,
        color,
      });
  }
  function catchBall(p) {
    s.flight = null;
    takeBall(p);
    p.catchPose = 0.32;
    s.grace = 0.16;
    s.stats[s.pos].complete++;
    announce("CAUGHT!", 0.55);
    emit(p, p.color);
    sound("catch");
    if (p.x >= 100) endPlay("td", 100);
  }
  function checkFlight() {
    if (!s.flight) return;
    const f = s.flight,
      t = f.t / f.duration;
    // Lob passes clear underneath defenders; only the descending catch window is live.
    const height = Math.sin(Math.PI * clamp(t, 0, 1)) * f.arc;
    const inBounds = s.ball.y >= 0 && s.ball.y <= 53.3;
    if (inBounds && t > (f.bullet ? 0.12 : 0.6) && height < 24) {
      const eligible = s.receivers
        .filter((p) => distance(p, s.ball) < (f.bullet ? 1.7 : 2.05))
        .sort((a, b) => distance(a, s.ball) - distance(b, s.ball));
      const defenders = s.defense
        .filter((d) => d.stumble <= 0 && distance(d, s.ball) < 1.45)
        .sort((a, b) => distance(a, s.ball) - distance(b, s.ball));
      if (
        defenders.length &&
        (!eligible.length ||
          distance(defenders[0], s.ball) + 0.4 < distance(eligible[0], s.ball))
      ) {
        endPlay("interception", s.ball.x);
        return;
      }
      if (eligible.length) {
        catchBall(eligible[0]);
        return;
      }
    }
    if (t >= 1) {
      if (f.ty < 0 || f.ty > 53.3 || f.tx < 0 || f.tx > 110) {
        endPlay("incomplete", s.los);
        return;
      }
      const rec = s.receivers
        .slice()
        .sort((a, b) => distance(a, s.ball) - distance(b, s.ball))[0];
      if (distance(rec, s.ball) < 2.5) {
        catchBall(rec);
      } else endPlay("incomplete", s.los);
    }
  }
  function simulate(dt) {
    for (const fx of s.effects) {
      fx.life -= dt;
      fx.x += fx.vx * dt;
      fx.y += fx.vy * dt;
      fx.z += fx.vz * dt;
      fx.vz -= 70 * dt;
    }
    s.effects = s.effects.filter((e) => e.life > 0);
    s.flashTime = Math.max(0, s.flashTime - dt);
    if (s.mode === "dead") {
      s.deadTime -= dt;
      if (s.deadTime <= 0 && s.afterDead) {
        const fn = s.afterDead;
        s.afterDead = null;
        fn();
      }
      return;
    }
    if (s.mode !== "live") return;
    const slow = s.drag && s.carrier === s.qb && !s.qb.running ? 0.3 : 1,
      sim = dt * slow;
    s.elapsed += sim;
    if (!s.ot && !s.conv) s.clock = Math.max(0, s.clock - sim * CLOCK_RATE);
    s.grace = Math.max(0, s.grace - sim);
    s.juke = Math.max(0, s.juke - sim);
    s.cooldown = Math.max(0, s.cooldown - sim);
    s.hesitate = Math.max(0, s.hesitate - sim);
    for (const p of [...s.offense, ...s.defense]) {
      p.prevX = p.x;
      p.prevY = p.y;
      p.catchPose = Math.max(0, p.catchPose - sim);
      p.throwPose = Math.max(0, (p.throwPose || 0) - sim);
    }
    if (s.carrier === s.qb && !s.qb.running)
      move(s.qb, s.los - 6.4, 26.65, 1.8, sim);
    if (
      s.play.type === "run" &&
      s.elapsed > 0.28 &&
      s.carrier === s.qb &&
      !s.qb.running
    )
      handoffRB();
    for (const p of s.receivers) {
      if (p === s.carrier) continue;
      if (
        s.flight &&
        s.flight.t > s.flight.duration * 0.3 &&
        distance(p, { x: s.flight.tx, y: s.flight.ty }) < 8
      ) {
        move(
          p,
          s.flight.tx,
          clamp(s.flight.ty, 0.5, 52.8),
          p.routeSpeed,
          sim,
          13,
        );
      } else if (s.carrier && s.carrier !== s.qb) {
        const nearest = s.defense
          .filter((d) => d.x > s.carrier.x - 1 && d.stumble <= 0)
          .sort((a, b) => distance(p, a) - distance(p, b))[0];
        if (nearest && distance(p, nearest) < 6)
          move(p, nearest.x - 0.4, nearest.y, p.routeSpeed * 0.8, sim);
        else route(p, sim);
      } else route(p, sim);
    }
    // The offensive line forms a pocket, then releases to block downfield.
    for (const p of s.offense.filter((p) => p.type === "OL")) {
      const d = s.defense[p.block % 4];
      const running = s.carrier && (s.carrier !== s.qb || s.qb.running);
      if (running)
        move(p, Math.max(s.los + 2, s.carrier.x + 2), p.baseY, 4.4, sim);
      else
        move(
          p,
          s.los - 0.3 + Math.min(0.4, s.elapsed * 0.1),
          d ? d.y : p.baseY,
          1.5,
          sim,
        );
    }
    if (s.carrier && (s.carrier !== s.qb || s.qb.running)) {
      const p = s.carrier;
      if (p.designed && s.elapsed < 1.5 && s.juke === 0) route(p, sim);
      else {
        const speed =
          (p === s.qb ? 6.9 : 8.8) *
          (0.83 + 0.17 * s.stamina) *
          (s.hesitate > 0 ? 0.14 : 1) *
          (s.dive > 0 ? 1.42 : 1);
        p.vx += (speed - p.vx) * (1 - Math.exp(-10 * sim));
        p.x += p.vx * sim;
        const maxY = s.juke > 0 ? 27 : 12;
        p.vy = clamp((s.runY - p.y) * 12, -maxY, maxY);
        p.y += p.vy * sim;
        p.anim += speed * sim * 1.5;
        s.stamina = Math.max(0.4, s.stamina - sim * 0.022);
      }
      if (s.dive > 0) {
        s.dive -= sim;
        if (s.dive <= 0) {
          endPlay(p.x >= 100 ? "td" : "dive", p.x);
          return;
        }
      }
      if (p.x >= 100) {
        endPlay("td", 100);
        return;
      }
      if (p.y < 0.1 || p.y > 53.2) {
        endPlay("out", p.x);
        return;
      }
    }
    if (s.flight) {
      const f = s.flight;
      f.t += sim;
      const t = Math.min(1, f.t / f.duration);
      s.ball = { x: f.sx + (f.tx - f.sx) * t, y: f.sy + (f.ty - f.sy) * t };
    } else if (s.carrier) s.ball = { x: s.carrier.x, y: s.carrier.y };
    for (const d of s.defense) {
      if (d.stumble > 0) {
        d.stumble -= sim;
        d.vx *= 0.85;
        d.vy *= 0.85;
        continue;
      }
      let tx,
        ty,
        speed = [6.4, 7.5, 8.5][s.difficulty];
      const pocket = s.carrier === s.qb && !s.qb.running;
      if (d.type === "DL") {
        const block = d.block;
        if (pocket && s.elapsed < d.rushAt) {
          tx = s.los + 0.45;
          ty = d.baseY;
          speed = 2.5;
        } else if (s.flight) {
          tx = s.qb.x;
          ty = s.qb.y;
          speed *= 0.5;
        } else {
          tx = s.carrier?.x ?? s.qb.x;
          ty = s.carrier?.y ?? s.qb.y;
          speed *= 0.82;
          if (block && distance(d, block) < 1.7) {
            speed *= 0.28;
            d.x += 0.06 * sim;
          }
        }
      } else if (s.carrier && !pocket) {
        const p = s.carrier;
        const lead = clamp(distance(d, p) / 28, 0, 0.4);
        tx = p.x + (p.vx || 0) * lead;
        ty = p.y + (p.vy || 0) * lead;
        const blocker = s.offense.find(
          (o) => o !== p && o.type !== "QB" && distance(o, d) < 1.35,
        );
        if (blocker && s.elapsed < 7) {
          speed *= 0.38;
        }
      } else if (
        s.flight &&
        s.flight.t > d.reaction &&
        (distance(d, { x: s.flight.tx, y: s.flight.ty }) < 13 ||
          s.flight.t / s.flight.duration > 0.75)
      ) {
        const landing = { x: s.flight.tx, y: clamp(s.flight.ty, 1, 52) };
        tx = landing.x;
        ty = landing.y;
        speed *= 0.9;
      } else if (s.scheme === "man" || (d.mark && s.elapsed < 1.1)) {
        tx = d.mark?.x + 1.8 || d.zoneX;
        ty = d.mark?.y ?? d.zoneY;
        speed *= 0.82;
      } else {
        tx = Math.min(105, d.zoneX + s.elapsed * 0.55);
        ty = d.zoneY;
        if (d.mark && Math.abs(d.mark.y - d.y) < 7 && d.mark.x > d.x - 4) {
          tx = d.mark.x + 2;
          ty = d.mark.y;
        }
        speed *= 0.8;
      }
      move(d, tx, clamp(ty, 0.8, 52.5), speed, sim, 6.8);
    }
    checkFlight();
    if (s.mode !== "live") return;
    if (s.carrier) {
      for (const d of s.defense) {
        if (d.stumble > 0 || distance(d, s.carrier) > 1.38) continue;
        if (s.juke > 0 || s.dive > 0) {
          d.stumble = 0.8;
          d.fallen = true;
          emit(d, "#c8b78a", 5);
          announce("MISSED TACKLE", 0.45);
          continue;
        }
        if (s.grace > 0) continue;
        const p = s.carrier;
        if (
          p !== s.qb &&
          !p.broken &&
          Math.abs(d.y - p.y) > 0.75 &&
          Math.random() < 0.22
        ) {
          p.broken = 1;
          d.stumble = 0.85;
          d.fallen = true;
          s.grace = 0.22;
          announce("STIFF ARM!", 0.5);
          emit(d, "#edd2a1", 6);
          continue;
        }
        p.fallen = true;
        d.fallen = true;
        emit(p, "#d0c49d", 9);
        if (
          p !== s.qb &&
          p.x > 0 &&
          Math.random() < [0.004, 0.008, 0.012][s.difficulty]
        ) {
          endPlay("fumble", p.x);
          return;
        }
        endPlay(
          p.x <= 0 ? "safety" : p === s.qb && !s.qb.running ? "sack" : "tackle",
          p.x,
        );
        return;
      }
    }
    if (s.elapsed > 21) {
      endPlay(s.flight ? "incomplete" : "tackle", s.carrier?.x ?? s.los);
      return;
    }
    const focus = s.carrier?.x ?? s.ball?.x ?? s.los,
      target = clamp(Math.max(s.los - 16, focus - 24), -12, cameraLimit());
    s.cam += (target - s.cam) * (1 - Math.exp(-5 * dt));
    if (s.drag && s.carrier === s.qb && !s.qb.running)
      s.aim = aim(s.drag.x0 - s.drag.x, s.drag.y0 - s.drag.y);
  }
  function beginKick(type) {
    if (type !== "extra" && s.mode !== "ready") return;
    s.mode = "kick";
    s.kick = { type, phase: 0, start: performance.now(), power: 0 };
    updateHUD();
    overlay(
      "SPECIAL TEAMS",
      type === "punt"
        ? "Punt"
        : type === "extra"
          ? "Extra point"
          : `${Math.round(117 - s.los)} yard field goal`,
      "Tap once for power. Then stop the marker in the green.",
      [],
    );
    const meter = document.createElement("div");
    meter.className = "meter";
    meter.innerHTML =
      '<div id="kfill" class="fill"></div><div id="ktarget" class="target" hidden></div><div id="kneedle" class="needle" hidden></div>';
    $("overlayContent").append(meter);
    const b = document.createElement("button");
    b.id = "kbtn";
    b.className = "primary";
    b.textContent = "SET POWER";
    b.onclick = kickTap;
    $("overlayContent").append(b);
  }
  function kickValue() {
    const k = s.kick;
    return (
      1 -
      Math.abs(
        (((performance.now() - k.start) / (k.phase ? 850 : 1050)) % 2) - 1,
      )
    );
  }
  function kickTap() {
    const k = s.kick;
    if (!k) return;
    const value = kickValue();
    if (k.phase === 0) {
      k.power = value;
      k.phase = 1;
      k.start = performance.now();
      $("ktarget").hidden = false;
      $("kneedle").hidden = false;
      $("kfill").style.width = "0";
      $("kbtn").textContent = "KICK!";
      return;
    }
    s.kick = null;
    hideOverlay();
    const accuracy = Math.abs(value - 0.5);
    sound("snap");
    if (k.type === "extra") {
      conversionResult(k.power > 0.3 && accuracy < 0.23 ? 1 : 0);
      return;
    }
    if (!s.ot) s.clock = Math.max(0, s.clock - 5);
    if (k.type === "punt") {
      const landed = s.los + Math.round(20 + k.power * 36 - accuracy * 8);
      switchPoss(
        `Punt. ${Math.round(landed - s.los)} yards.`,
        landed >= 100 ? 20 : 100 - landed,
      );
      return;
    }
    const good = 24 + k.power * 42 >= 117 - s.los && accuracy < 0.18;
    if (good) {
      s.scores[s.pos] += 3;
      switchPoss("The field goal is good!", 25);
    } else switchPoss("The field goal is wide.", Math.max(20, 107 - s.los));
  }
  function captureScreen() {
    return {
      mode: s.mode,
      nodes: [...$("overlayContent").childNodes],
      hidden: $("overlay").hidden,
      resumeAction,
      kickElapsed: s.kick ? performance.now() - s.kick.start : 0,
    };
  }
  function restoreScreen(screen) {
    s.mode = screen.mode;
    resumeAction = screen.resumeAction;
    $("overlayContent").replaceChildren(...screen.nodes);
    $("overlay").hidden = screen.hidden;
    if (s.kick) s.kick.start = performance.now() - screen.kickElapsed;
    updateHUD();
  }
  function pause() {
    if (!["ready", "live", "dead", "kick"].includes(s.mode)) return;
    const screen = captureScreen();
    resumeAction = () => restoreScreen(screen);
    s.mode = "pause";
    s.drag = null;
    s.aim = null;
    overlay(
      "TAKE A BREATHER",
      "Game paused.",
      `${s.names[0]} ${s.scores[0]} — ${s.scores[1]} ${s.names[1]}`,
      [
        {
          label: "BACK TO THE GAME",
          fn: resumeAction,
        },
        { label: "HOW TO PLAY", fn: openHelp },
      ],
    );
    updateHUD();
  }
  function reset() {
    clearSave();
    s.mode = "setup";
    s.flight = null;
    s.drag = null;
    s.kick = null;
    s.period = null;
    resumeAction = null;
    helpResume = null;
    s.flashTime = 0;
    hideOverlay();
    $("game").hidden = true;
    $("setup").hidden = false;
    $("resume").hidden = true;
  }
  function openHelp() {
    if (["live", "dead", "kick"].includes(s.mode)) {
      helpResume = captureScreen();
      s.mode = "pause";
      s.drag = null;
      s.aim = null;
    }
    $("helpDialog").showModal();
  }
  function coords(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * art.H,
    };
  }
  function togglePass() {
    if (s.mode === "live" && s.carrier === s.qb && !s.qb.running) {
      s.passType = s.passType === "arc" ? "bullet" : "arc";
      updateHUD();
      sound("click");
    }
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (s.mode === "ready") {
      snap();
      const p = coords(e);
      s.drag = {
        ...p,
        x0: p.x,
        y0: p.y,
        id: e.pointerId,
        started: performance.now(),
      };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      e.preventDefault();
      return;
    }
    if (s.mode !== "live") return;
    e.preventDefault();
    if (e.button === 2) return;
    if (s.drag && s.drag.id !== e.pointerId) {
      togglePass();
      return;
    }
    const p = coords(e);
    s.drag = {
      ...p,
      x0: p.x,
      y0: p.y,
      id: e.pointerId,
      started: performance.now(),
      running: s.carrier && (s.carrier !== s.qb || s.qb.running),
    };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!s.drag || s.drag.id !== e.pointerId) return;
    const p = coords(e);
    s.drag.x = p.x;
    s.drag.y = p.y;
    if (s.carrier === s.qb && !s.qb.running)
      s.aim = aim(s.drag.x0 - p.x, s.drag.y0 - p.y);
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!s.drag || s.drag.id !== e.pointerId) return;
    const d = s.drag,
      p = coords(e);
    s.drag = null;
    s.aim = null;
    if (s.mode !== "live" || s.flight) return;
    const dx = p.x - d.x0,
      dy = p.y - d.y0;
    if (s.carrier === s.qb && !s.qb.running) {
      if (Math.hypot(dx, dy) < 12) {
        const bx = (s.rb.x - s.cam) * art.PX,
          by = art.TOP + s.rb.y * art.PY;
        if (Math.hypot(p.x - bx, p.y - by) < 35) handoffRB();
      } else throwBall(-dx, -dy);
    } else if (s.carrier) {
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 22) {
        if (dx > 0) dive();
        else hesitate();
      } else if (Math.abs(dy) > 15) juke(dy > 0 ? 1 : -1);
    }
  });
  canvas.addEventListener("pointercancel", () => {
    s.drag = null;
    s.aim = null;
  });
  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    togglePass();
  });
  document.addEventListener("keydown", (e) => {
    if (
      /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) ||
      (e.target.tagName === "BUTTON" && e.key === " ") ||
      $("playbookDialog").open ||
      $("helpDialog").open
    )
      return;
    const keys = [
      " ",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "w",
      "a",
      "s",
      "d",
      "b",
      "Escape",
    ];
    if (!keys.includes(e.key) || e.repeat) return;
    e.preventDefault();
    if (e.key === "Escape") {
      if (s.mode === "pause" && resumeAction) resumeAction();
      else pause();
      return;
    }
    if (e.key === " ") {
      if (s.mode === "kick") kickTap();
      else if (s.mode === "ready") snap();
      else runAction();
    } else if (e.key === "ArrowUp" || e.key === "w") juke(-1);
    else if (e.key === "ArrowDown" || e.key === "s") juke(1);
    else if (e.key === "ArrowRight" || e.key === "a") dive();
    else if (e.key === "ArrowLeft" || e.key === "d") hesitate();
    else if (e.key === "b") togglePass();
  });
  $("start").onclick = start;
  $("resume").onclick = restore;
  $("snap").onclick = snap;
  $("run").onclick = runAction;
  $("up").onclick = () => juke(-1);
  $("downBtn").onclick = () => juke(1);
  $("throwType").onclick = togglePass;
  $("fg").onclick = () => beginKick("fg");
  $("punt").onclick = () => beginKick("punt");
  $("pause").onclick = pause;
  $("flip").onclick = () => {
    if (s.mode === "ready") {
      s.flip = !s.flip;
      prepare(false);
    }
  };
  $("playbook").onclick = openPlaybook;
  $("closePlaybook").onclick = () => $("playbookDialog").close();
  $("help").onclick = openHelp;
  $("closeHelp").onclick = () => $("helpDialog").close();
  $("helpDialog").addEventListener("close", () => {
    if (helpResume) {
      const screen = helpResume;
      helpResume = null;
      restoreScreen(screen);
    }
  });
  $("sound").onclick = () => {
    soundOn = !soundOn;
    $("sound").textContent = soundOn ? "SOUND ON" : "SOUND OFF";
    $("sound").setAttribute(
      "aria-label",
      soundOn ? "Disable sound" : "Enable sound",
    );
    sound("click");
  };
  $("reset").onclick = () => {
    if (s.mode === "final") {
      reset();
      return;
    }
    const screen = captureScreen();
    resumeAction = () => restoreScreen(screen);
    s.mode = "pause";
    s.drag = null;
    s.aim = null;
    overlay(
      "NEW RIVALRY",
      "Start over?",
      "Your current match will be cleared.",
      [
        {
          label: "KEEP PLAYING",
          fn: resumeAction,
        },
        { label: "NEW GAME", fn: reset },
      ],
    );
  };
  $("fullscreen").onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else
      $("app")
        .requestFullscreen?.()
        .catch(() => {});
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && ["live", "dead", "kick"].includes(s.mode)) pause();
  });
  // Handle PWA updates with one clean reload at a safe screen, never mid-play.
  let updatePending = false;
  const safeRefresh = () => {
    if (updatePending && ["setup", "handoff", "ready"].includes(s.mode)) {
      save();
      location.reload();
    }
  };
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      updatePending = true;
      safeRefresh();
    });
  function frame(now) {
    const dt = Math.min(0.1, (now - (lastFrame || now)) / 1000);
    lastFrame = now;
    animTime += dt;
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      simulate(1 / 60);
      accumulator -= 1 / 60;
    }
    if (s.mode !== "setup") art.draw(canvas, s, animTime, accumulator * 60);
    if (s.mode === "kick" && s.kick) {
      const v = kickValue();
      if (s.kick.phase === 0) $("kfill").style.width = v * 100 + "%";
      else $("kneedle").style.left = v * 100 + "%";
    }
    hudTimer += dt;
    if (hudTimer > 0.1) {
      hudTimer = 0;
      if (s.mode !== "setup") updateHUD();
      safeRefresh();
    }
    requestAnimationFrame(frame);
  }
  function cameraLimit() {
    return Math.max(43, 110 - (canvas.width || 1100) / art.PX);
  }
  function resizeField() {
    canvas.width =
      window.innerWidth < 600 && window.innerHeight > window.innerWidth
        ? 720
        : art.W;
    canvas.height = art.H;
    canvas.style.aspectRatio = `${canvas.width}/${canvas.height}`;
    s.cam = clamp(s.cam, -12, cameraLimit());
  }
  window.addEventListener?.("resize", resizeField);
  resizeField();
  swatches();
  $("resume").hidden = !readSave();
  art.cover($("coverField"));
  requestAnimationFrame(frame);
})();
