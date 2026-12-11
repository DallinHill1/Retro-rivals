const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

function boot(storage = new Map()) {
  let now = 1000;
  const els = new Map();
  const ctx = new Proxy(
    {},
    {
      get: (obj, key) => obj[key] ?? (() => {}),
      set: (obj, key, value) => ((obj[key] = value), true),
    },
  );
  class Element {
    constructor(tag = "DIV") {
      this.tagName = tag.toUpperCase();
      this.hidden = false;
      this.childNodes = [];
      this.listeners = {};
      this.style = { setProperty() {} };
      this.classList = { toggle() {} };
      this.value = "";
      this.open = false;
      this.width = 960;
      this.height = 480;
      this.textContent = "";
    }
    set id(value) {
      this._id = value;
      els.set(value, this);
    }
    get id() {
      return this._id;
    }
    set innerHTML(value) {
      this.childNodes = [];
      for (const [, id] of value.matchAll(/id="([^"]+)"/g)) {
        const el = new Element();
        el.id = id;
        this.append(el);
      }
    }
    append(...nodes) {
      this.childNodes.push(...nodes);
    }
    replaceChildren(...nodes) {
      this.childNodes = nodes;
    }
    setAttribute() {}
    focus() {}
    setPointerCapture() {}
    addEventListener(name, fn) {
      this.listeners[name] = fn;
    }
    getContext() {
      return ctx;
    }
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 960, height: 480 };
    }
    showModal() {
      this.open = true;
    }
    close() {
      this.open = false;
      this.listeners.close?.();
    }
    get parentElement() {
      return this;
    }
  }
  const get = (id) => {
    if (!els.has(id)) {
      const el = new Element();
      el.id = id;
    }
    return els.get(id);
  };
  const document = {
    getElementById: get,
    createElement: (tag) => new Element(tag),
    listeners: {},
    addEventListener(name, fn) {
      this.listeners[name] = fn;
    },
    fonts: { ready: Promise.resolve() },
    hidden: false,
  };
  get("n0").value = "Home";
  get("n1").value = "Away";
  get("duration").value = "60";
  get("difficulty").value = "1";
  get("overlay").hidden = true;
  const window = { innerWidth: 960, innerHeight: 680, addEventListener() {} };
  const random = Object.create(Math);
  let seed = 923;
  random.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sandbox = {
    window,
    document,
    Math: random,
    console,
    performance: { now: () => now },
    requestAnimationFrame() {},
    navigator: {},
    location: { reload() {} },
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(
    fs.readFileSync(path.join(root, "playbook.js"), "utf8"),
    sandbox,
  );
  vm.runInContext(
    fs.readFileSync(path.join(root, "stadium.js"), "utf8"),
    sandbox,
  );
  sandbox.RivalsPlaybook = window.RivalsPlaybook;
  sandbox.RivalsStadium = window.RivalsStadium;
  const source = fs
    .readFileSync(path.join(root, "game.js"), "utf8")
    .replace(
      /\}\)\(\);\s*$/,
      `window.testGame={s,start,prepare,snap,simulate,aim,throwBall,checkFlight,endPlay,handoffRB,runAction,nextPeriod,finishPeriod,switchPoss,conversionResult,restore,pause,beginKick,kickTap,kickValue,showConversion,openHelp,finishGame,reset,frame,save};})();`,
    );
  vm.runInContext(source, sandbox);
  const game = window.testGame;
  return {
    ...game,
    get,
    document,
    storage,
    art: window.RivalsStadium,
    tick(seconds) {
      for (let i = 0; i < Math.ceil(seconds * 60); i++) game.simulate(1 / 60);
    },
    advance(ms) {
      now += ms;
    },
    button(text) {
      const b = get("overlayContent").childNodes.find(
        (el) => el.tagName === "BUTTON" && el.textContent === text,
      );
      assert.ok(b, `Missing button ${text}`);
      b.onclick();
    },
    key(key, target = "CANVAS") {
      document.listeners.keydown({
        key,
        target: { tagName: target },
        repeat: false,
        preventDefault() {},
      });
    },
  };
}
const plain = (value) => JSON.parse(JSON.stringify(value));

test("quarter reload preserves the down, spot, and pending play", () => {
  const g = boot();
  g.start();
  g.prepare();
  Object.assign(g.s, { q: 1, clock: 0, los: 43, line: 50, down: 3 });
  g.nextPeriod({ type: "play" });
  assert.equal(g.s.mode, "period");
  const r = boot(g.storage);
  r.restore();
  assert.equal(r.s.q, 2);
  assert.equal(r.s.down, 3);
  assert.equal(r.s.los, 43);
  assert.equal(r.s.mode, "period");
  r.finishPeriod();
  assert.equal(r.s.mode, "ready");
  assert.equal(r.s.down, 3);
  assert.equal(r.s.los, 43);
  assert.equal(r.s.clock, 60);
});

test("quarter-ending turnover reload retains the next player and field position", () => {
  const g = boot();
  g.start();
  g.prepare();
  Object.assign(g.s, { q: 1, clock: 0, pos: 0, los: 67 });
  g.switchPoss("Punt.", 26);
  const r = boot(g.storage);
  r.restore();
  assert.equal(r.s.pos, 1);
  r.finishPeriod();
  assert.equal(r.s.mode, "handoff");
  assert.equal(r.s.los, 26);
  assert.equal(r.s.down, 1);
});

test("halftime reload gives the other team its kickoff from the 25", () => {
  const g = boot();
  g.start();
  g.prepare();
  Object.assign(g.s, { q: 2, clock: 0, opening: 0, pos: 0, los: 85 });
  g.nextPeriod({ type: "play" });
  const r = boot(g.storage);
  r.restore();
  assert.equal(r.s.q, 3);
  assert.equal(r.s.pos, 1);
  assert.equal(r.s.mode, "period");
  r.finishPeriod();
  assert.equal(r.s.los, 25);
  assert.equal(r.s.pos, 1);
});

test("overtime reload retains equal-possession rules", () => {
  const g = boot();
  g.start();
  g.prepare();
  Object.assign(g.s, { q: 4, clock: 0, scores: [7, 7], pos: 0 });
  g.nextPeriod({ type: "play" });
  const r = boot(g.storage);
  r.restore();
  assert.equal(r.s.ot, true);
  assert.equal(r.s.mode, "period");
  r.finishPeriod();
  r.s.scores[0] += 3;
  r.switchPoss("Field goal", 25);
  assert.equal(r.s.mode, "handoff");
  assert.equal(r.s.pos, 1);
  assert.equal(r.s.otDrives, 1);
  r.switchPoss("Stopped", 25);
  assert.equal(r.s.mode, "final");
  assert.equal(r.storage.size, 0);
});

test("touchdown on the final play allows its conversion before the final whistle", () => {
  const g = boot();
  g.start();
  g.prepare();
  g.snap();
  Object.assign(g.s, { q: 4, clock: 0, scores: [0, 0], pos: 0 });
  g.endPlay("td", 100);
  g.tick(1.2);
  assert.equal(g.s.mode, "conversion");
  assert.equal(g.s.scores[0], 6);
  g.conversionResult(1);
  assert.equal(g.s.scores[0], 7);
  assert.equal(g.s.mode, "final");
});

test("four incomplete passes switch the device to the other player", () => {
  const g = boot();
  g.start();
  g.prepare();
  const first = g.s.pos;
  for (let i = 0; i < 4; i++) {
    g.snap();
    g.endPlay("incomplete", g.s.los);
    g.tick(1.2);
  }
  assert.equal(g.s.mode, "handoff");
  assert.equal(g.s.pos, 1 - first);
  assert.equal(g.s.down, 1);
  assert.equal(g.s.los, 75);
});

test("cancel New Game restores every blocking screen and its original working controls", () => {
  for (const kind of ["handoff", "conversion", "period", "kick", "pause"]) {
    const g = boot();
    g.start();
    if (kind !== "handoff") g.prepare();
    if (kind === "conversion") g.showConversion();
    if (kind === "period") {
      g.s.clock = 0;
      g.nextPeriod({ type: "play" });
    }
    if (kind === "kick") g.beginKick("punt");
    if (kind === "pause") g.pause();
    const nodes = [...g.get("overlayContent").childNodes];
    const mode = g.s.mode;
    g.get("reset").onclick();
    assert.equal(g.s.mode, "pause");
    g.button("KEEP PLAYING");
    assert.equal(g.s.mode, mode);
    assert.deepEqual(g.get("overlayContent").childNodes, nodes);
    assert.equal(g.get("overlay").hidden, false);
    if (kind === "handoff") g.button(`${g.s.names[g.s.pos]} · START DRIVE`);
    if (kind === "conversion") g.button("GO FOR TWO");
    if (kind === "period") g.button("KEEP IT GOING");
    if (kind === "kick") g.button("SET POWER");
    if (kind === "pause") g.button("BACK TO THE GAME");
    assert.notEqual(g.s.mode, "pause");
  }
});

test("Escape cancels nested confirmation without losing the pause menu", () => {
  const g = boot();
  g.start();
  g.prepare();
  g.snap();
  g.pause();
  g.get("reset").onclick();
  g.key("Escape");
  assert.equal(g.s.mode, "pause");
  g.key("Escape");
  assert.equal(g.s.mode, "live");
});

test("help and tab changes pause the kick meter without consuming its timing", () => {
  const g = boot();
  g.start();
  g.prepare();
  g.beginKick("punt");
  g.advance(420);
  const before = g.kickValue();
  g.openHelp();
  g.advance(4000);
  g.get("helpDialog").close();
  assert.equal(g.s.mode, "kick");
  assert.equal(g.kickValue(), before);
  g.document.hidden = true;
  g.document.listeners.visibilitychange();
  assert.equal(g.s.mode, "pause");
  g.advance(3000);
  g.button("BACK TO THE GAME");
  assert.equal(g.s.mode, "kick");
  assert.equal(g.kickValue(), before);
});

test("pullback controls throw along the displayed arc and cap the arm range", () => {
  const g = boot();
  g.start();
  g.prepare();
  g.snap();
  const a = g.aim(120, 30);
  g.throwBall(120, 30);
  assert.equal(g.s.carrier, null);
  assert.equal(g.s.flight.tx, a.x);
  assert.equal(g.s.flight.ty, a.y);
  assert.ok(g.aim(10000, 0).yards <= 46.00001);
  assert.equal(g.s.flight.arc, Math.min(84, 34 + a.yards * 1.05));
});

test("bullet passes can be intercepted underneath while high passes clear the same defender", () => {
  for (const bullet of [true, false]) {
    const g = boot();
    g.start();
    g.prepare();
    g.snap();
    g.s.flight = {
      t: 0.3,
      duration: 1,
      arc: bullet ? 12 : 72,
      bullet,
      ty: 26,
      tx: 45,
    };
    g.s.ball = { x: 30, y: 26 };
    g.s.receivers.forEach((p) => {
      p.x = 80;
      p.y = 45;
    });
    g.s.defense.forEach((d) => {
      d.x = 80;
      d.y = 4;
    });
    Object.assign(g.s.defense[0], { x: 30, y: 26 });
    g.checkFlight();
    assert.equal(g.s.mode, bullet ? "dead" : "live");
  }
});

test("catches must occur in bounds and complete near the aimed landing point", () => {
  const g = boot();
  g.start();
  g.prepare();
  g.snap();
  g.s.defense = [];
  Object.assign(g.s.receivers[0], { x: 40, y: 22 });
  g.s.ball = { x: 40, y: 22 };
  g.s.flight = { t: 1, duration: 1, arc: 60, bullet: false, tx: 40, ty: 22 };
  g.checkFlight();
  assert.equal(g.s.carrier, g.s.receivers[0]);
  assert.equal(g.s.stats[g.s.pos].complete, 1);
  g.prepare();
  g.snap();
  g.s.defense = [];
  Object.assign(g.s.receivers[0], { x: 40, y: -1 });
  g.s.ball = { x: 40, y: -1 };
  g.s.flight = { t: 1, duration: 1, arc: 60, bullet: false, tx: 40, ty: -1 };
  g.checkFlight();
  assert.equal(g.s.mode, "dead");
  assert.equal(g.s.stats[g.s.pos].complete, 1);
});

test("a late tap still hands off and keyboard controls dodge, dive, and hesitate", () => {
  const g = boot();
  g.start();
  g.prepare();
  g.snap();
  g.s.elapsed = 2;
  g.runAction();
  assert.equal(g.s.carrier, g.s.rb);
  g.key("a");
  assert.ok(g.s.dive > 0);
  assert.equal(g.s.carrier.diving, true);
  g.prepare();
  g.snap();
  g.runAction();
  g.key("d");
  assert.ok(g.s.hesitate > 0);
});

test("tapping the blue circle snaps and hands the ball to the running back", () => {
  const g = boot();
  g.start();
  g.prepare();
  const p = {
    clientX: (g.s.rb.x - g.s.cam) * g.art.PX,
    clientY: g.art.TOP + g.s.rb.y * g.art.PY,
    pointerId: 1,
    button: 0,
    preventDefault() {},
  };
  g.get("field").listeners.pointerdown(p);
  g.get("field").listeners.pointerup(p);
  assert.equal(g.s.mode, "live");
  assert.equal(g.s.carrier, g.s.rb);
});

test("full deterministic matches reach a final whistle with alternating drives", () => {
  for (const difficulty of [0, 1, 2]) {
    const g = boot();
    g.start();
    g.prepare();
    g.s.difficulty = difficulty;
    g.s.los = 80;
    g.beginKick("fg");
    g.advance(900);
    g.kickTap();
    g.advance(425);
    g.kickTap();
    assert.equal(
      g.s.scores.reduce((a, b) => a + b),
      3,
    );
    let plays = 0;
    while (g.s.mode !== "final" && plays < 400) {
      if (g.s.mode === "ready") {
        g.snap();
        g.runAction();
        plays++;
        g.tick(23);
      } else if (g.s.mode === "dead") g.tick(1.2);
      else if (g.s.mode === "handoff") g.prepare();
      else if (g.s.mode === "period") g.finishPeriod();
      else if (g.s.mode === "conversion") g.conversionResult(1);
      else throw Error("Unexpected mode " + g.s.mode);
      g.art.draw(g.get("field"), g.s, 0, 1);
      for (const p of [...g.s.offense, ...g.s.defense])
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    }
    assert.equal(
      g.s.mode,
      "final",
      JSON.stringify({
        difficulty,
        plays,
        q: g.s.q,
        ot: g.s.ot,
        scores: g.s.scores,
        los: g.s.los,
      }),
    );
    assert.ok(plays < 400);
    assert.equal(g.storage.size, 0);
  }
});

test("whole-yard spots keep the gain and yards-to-go display consistent", () => {
  const g = boot();
  g.start();
  g.prepare();
  g.s.los = 40;
  g.s.line = 50;
  g.snap();
  g.endPlay("tackle", 48.97);
  g.tick(1.2);
  assert.equal(g.s.los, 49);
  assert.equal(g.s.driveYards, 9);
  assert.equal(g.get("down").textContent, "2ND & 1");
  g.snap();
  g.endPlay("tackle", 50.1);
  g.tick(1.2);
  assert.equal(g.s.down, 1);
  assert.equal(g.s.line, 60);
  assert.equal(g.s.driveYards, 10);
});

test("aiming keeps the clock, routes, and defensive rush at full speed", () => {
  const normal = boot();
  const aiming = boot();
  for (const g of [normal, aiming]) {
    g.start();
    g.prepare();
    g.snap();
  }
  aiming.s.drag = { x0: 180, y0: 160, x: 110, y: 175, id: 1 };
  normal.tick(1);
  aiming.tick(1);
  assert.equal(aiming.s.elapsed, normal.s.elapsed);
  assert.equal(aiming.s.clock, normal.s.clock);
  for (const key of ["offense", "defense"]) {
    assert.deepEqual(
      plain(aiming.s[key].map((p) => [p.x, p.y])),
      plain(normal.s[key].map((p) => [p.x, p.y])),
    );
  }
  assert.ok(aiming.s.aim);
});
