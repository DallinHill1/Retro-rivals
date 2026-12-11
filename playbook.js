/* Original route concepts in yards: forward distance and lateral offset. */
((root) => {
  "use strict";
  const formations = {
    spread: {
      name: "Shotgun Spread",
      spots: [
        [-0.6, 6],
        [-1.3, 17],
        [-0.7, 37],
        [-0.5, 47],
        [-7.8, 31],
      ],
    },
    trips: {
      name: "Trips Right",
      spots: [
        [-0.6, 7],
        [-1.7, 34],
        [-0.6, 40],
        [-1.5, 47],
        [-7.8, 22],
      ],
    },
    bunch: {
      name: "Bunch",
      spots: [
        [-0.8, 7],
        [-1.8, 36],
        [-0.3, 39],
        [-2.1, 42],
        [-7.5, 29],
      ],
    },
    tight: {
      name: "Singleback",
      spots: [
        [-0.7, 7],
        [-0.6, 20],
        [-0.7, 33],
        [-0.6, 47],
        [-9, 26.65],
      ],
    },
    empty: {
      name: "Empty Wide",
      spots: [
        [-0.5, 5],
        [-1.2, 14],
        [-0.5, 36],
        [-0.5, 48],
        [-1.7, 43],
      ],
    },
  };
  const plays = [
    {
      id: "mesh",
      name: "Mesh Cross",
      formation: "spread",
      tag: "SHORT · CROSSERS",
      read: "Let the shallow crossers separate. Lead them across the middle.",
      routes: [
        [
          [7, 0],
          [10, 14],
          [28, 20],
        ],
        [
          [4, 0],
          [7, 20],
          [23, 20],
        ],
        [
          [5, 0],
          [8, -20],
          [23, -20],
        ],
        [
          [16, 0],
          [32, -14],
        ],
        [
          [0, 7],
          [7, 10],
        ],
      ],
    },
    {
      id: "flood",
      name: "Sideline Flood",
      formation: "trips",
      tag: "MEDIUM · LEVELS",
      read: "Three depths, one sideline. Take the open level.",
      routes: [
        [
          [11, 0],
          [28, 14],
        ],
        [
          [4, 0],
          [8, 15],
          [18, 15],
        ],
        [
          [12, 0],
          [16, 9],
          [27, 9],
        ],
        [
          [30, 0],
          [45, 0],
        ],
        [
          [0, 9],
          [5, 18],
        ],
      ],
    },
    {
      id: "curls",
      name: "Curl & Flat",
      formation: "spread",
      tag: "SHORT · COMEBACKS",
      read: "Wait for the curl to turn back. The flat is your safety valve.",
      routes: [
        [
          [13, 0],
          [10, 2],
        ],
        [
          [6, 0],
          [8, -10],
          [17, -10],
        ],
        [
          [12, 0],
          [9, -2],
        ],
        [
          [15, 0],
          [12, -3],
        ],
        [
          [0, 9],
          [5, 14],
        ],
      ],
    },
    {
      id: "wheel",
      name: "Wheel Deal",
      formation: "bunch",
      tag: "DEEP · RB WHEEL",
      read: "The back swings wide, then accelerates up the sideline.",
      routes: [
        [
          [10, 0],
          [32, 17],
        ],
        [
          [7, 0],
          [10, -14],
          [25, -14],
        ],
        [
          [12, 0],
          [20, 8],
        ],
        [
          [5, 3],
          [8, 7],
          [24, 7],
        ],
        [
          [0, 16],
          [5, 18],
          [32, 18],
        ],
      ],
    },
    {
      id: "levels",
      name: "Dagger",
      formation: "trips",
      tag: "MEDIUM · DIG",
      read: "Clear out deep, then hit the deep dig underneath.",
      routes: [
        [
          [8, 0],
          [28, 19],
        ],
        [
          [10, 0],
          [14, -17],
          [29, -17],
        ],
        [
          [30, 0],
          [44, 0],
        ],
        [
          [6, 0],
          [9, -15],
          [22, -15],
        ],
        [
          [2, -8],
          [10, -8],
        ],
      ],
    },
    {
      id: "smash",
      name: "Smash Corner",
      formation: "spread",
      tag: "MEDIUM · HIGH / LOW",
      read: "Read the cornerback. Hitch underneath or loft the corner route.",
      routes: [
        [
          [7, 0],
          [5, 0],
        ],
        [
          [11, 0],
          [24, -14],
        ],
        [
          [11, 0],
          [25, 13],
        ],
        [
          [7, 0],
          [5, 0],
        ],
        [
          [0, -4],
          [9, -9],
        ],
      ],
    },
    {
      id: "verts",
      name: "Four Streaks",
      formation: "empty",
      tag: "DEEP · VERTICAL",
      read: "Give the wideouts a step. Put the ball ahead of their stride.",
      routes: [
        [
          [38, 0],
          [50, 0],
        ],
        [
          [14, 0],
          [38, 3],
        ],
        [
          [13, 0],
          [39, -4],
        ],
        [
          [38, 0],
          [50, 0],
        ],
        [
          [5, 0],
          [8, -14],
          [20, -14],
        ],
      ],
    },
    {
      id: "slants",
      name: "Slant City",
      formation: "tight",
      tag: "QUICK · INSIDE",
      read: "A quick release beats the rush. Hit the inside shoulder.",
      routes: [
        [
          [3, 0],
          [19, 15],
        ],
        [
          [4, 0],
          [16, 12],
        ],
        [
          [5, 0],
          [20, -13],
        ],
        [
          [3, 0],
          [19, -15],
        ],
        [
          [0, -8],
          [9, -14],
        ],
      ],
    },
    {
      id: "zig",
      name: "Zig Zag",
      formation: "bunch",
      tag: "SHORT · DOUBLE MOVE",
      read: "Sell the inside cut, then break back toward the sideline.",
      routes: [
        [
          [10, 0],
          [28, 14],
        ],
        [
          [4, -5],
          [8, -5],
          [10, 6],
          [21, 6],
        ],
        [
          [8, 0],
          [7, -9],
        ],
        [
          [3, -5],
          [5, -5],
          [8, 6],
        ],
        [
          [0, -11],
          [9, -14],
        ],
      ],
    },
    {
      id: "post",
      name: "Post Office",
      formation: "spread",
      tag: "DEEP · POST / OVER",
      read: "The post opens the middle. Lead the deep crossing route.",
      routes: [
        [
          [15, 0],
          [35, 18],
        ],
        [
          [9, 0],
          [27, 16],
        ],
        [
          [7, 0],
          [10, -12],
          [22, -12],
        ],
        [
          [16, 0],
          [35, -15],
        ],
        [
          [0, 7],
          [9, 9],
        ],
      ],
    },
    {
      id: "screen",
      name: "Slip Screen",
      formation: "trips",
      tag: "QUICK · RB SCREEN",
      read: "Let the rush come to you, then drop it to the back.",
      screen: true,
      routes: [
        [[30, 0]],
        [
          [7, 0],
          [17, 8],
        ],
        [
          [4, 0],
          [14, -4],
        ],
        [
          [6, 0],
          [18, -5],
        ],
        [
          [0, -6],
          [-1, -11],
          [7, -11],
        ],
      ],
    },
    {
      id: "comeback",
      name: "Comeback Kid",
      formation: "empty",
      tag: "MEDIUM · TIMING",
      read: "Throw as the wideout plants and turns back toward you.",
      routes: [
        [
          [18, 0],
          [13, -2],
        ],
        [
          [7, 0],
          [10, 12],
          [21, 12],
        ],
        [
          [13, 0],
          [10, -2],
        ],
        [
          [19, 0],
          [14, 2],
        ],
        [
          [8, 0],
          [15, -14],
        ],
      ],
    },
    {
      id: "seams",
      name: "Seam Split",
      formation: "tight",
      tag: "DEEP · SPLIT SAFETY",
      read: "Attack the gap between the safety and outside coverage.",
      routes: [
        [
          [7, 0],
          [9, -3],
          [32, -3],
        ],
        [
          [12, 0],
          [35, 0],
        ],
        [
          [12, 0],
          [35, 0],
        ],
        [
          [14, 0],
          [32, -13],
        ],
        [
          [0, 9],
          [5, 14],
        ],
      ],
    },
    {
      id: "sweep",
      name: "Outside Sweep",
      formation: "tight",
      tag: "RUN · EDGE",
      type: "run",
      read: "The back takes it outside. Juke at the edge and turn upfield.",
      routes: [
        [[12, 3]],
        [[8, -10]],
        [[5, 6]],
        [[10, -4]],
        [
          [0, 13],
          [7, 17],
          [32, 17],
        ],
      ],
    },
    {
      id: "draw",
      name: "Inside Draw",
      formation: "spread",
      tag: "RUN · INSIDE",
      type: "run",
      read: "Follow the blockers through the middle, then pick a lane.",
      routes: [
        [[16, 0]],
        [[8, 0]],
        [[9, 0]],
        [[16, 0]],
        [
          [0, -4],
          [6, -4],
          [20, -1],
        ],
      ],
    },
    {
      id: "counter",
      name: "Counter Punch",
      formation: "bunch",
      tag: "RUN · MISDIRECTION",
      type: "run",
      read: "A step right, then cut back left. Let the blocks develop.",
      routes: [
        [[13, 4]],
        [[6, -7]],
        [[7, -8]],
        [[12, -8]],
        [
          [0, 4],
          [1, -10],
          [10, -14],
          [26, -14],
        ],
      ],
    },
  ];
  const routeColors = ["#ffd36a", "#76d6ff", "#ff9883", "#d4adff", "#a4e5a1"];
  function build(play, los, flip = false) {
    return formations[play.formation].spots.map(([x, y], i) => {
      const baseY = flip ? 53.3 - y : y;
      return {
        x: los + x,
        y: baseY,
        number: [11, 18, 87, 81, 22][i],
        color: routeColors[i],
        points: play.routes[i].map(([dx, dy]) => ({
          x: Math.min(108, los + dx),
          y: Math.max(1.1, Math.min(52.2, baseY + (flip ? -dy : dy))),
        })),
      };
    });
  }
  const api = { plays, formations, routeColors, build };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RivalsPlaybook = api;
})(typeof window !== "undefined" ? window : this);
