/*
 * The live phone at the start of the page: <div id="phone"> with a picture of it inside.
 *
 * The shape, the lights and the labels are made here in code; data-home="FILE" on the element
 * names the screenshot on the display. The live phone starts in the same pose as the picture and
 * blends into it only when it is complete, so that only the time appears: the visitor's own, which
 * neither picture contains. If anything fails, the picture stays. Nothing that is typed leaves the
 * page.
 *
 * Units are millimetres. x points right and y up, both from the centre of the phone; z points
 * out of the front. Places on the phone are given as in a drawing: y from the top edge down.
 *
 * "?still" in the address draws one fixed pose for screenshots, "?still=-150,10" another one
 * (turn and height of the camera in degrees).
 */
(() => {
  'use strict';

  const THREE_URL = new URL('../vendor/three-0.185.1/three.module.min.js', document.currentScript.src);

  const W = 75, H = 117.8, T = 10.4;              // the body
  const FRONT = T / 2;
  const PLATE = { top: 82.6, w: 73, h: 34.2 };    // the keyboard field
  const SCREEN = { px: 1080, py: 1200, w: 68.4, h: 76.1, y: 41.3, r: 6 };
  const ATLAS = { w: 2048, h: 960, scale: 2048 / PLATE.w };
  const TRAVEL = 0.38;                            // how far a key goes down

  const COLOR = {
    frame: 0x52535c, stripe: 0x60616b, back: 0x55545a, keys: 0x1f2126,
    side: 0xe0202f,                               // the programmable key is red on the real phone
    black: 0x000000,
  };

  const rad = (d) => d * Math.PI / 180;
  const REST = { yaw: rad(-25), tilt: rad(7) };   // the pose it returns to

  const still = new URLSearchParams(location.search).get('still');   // null without the query

  // ---------------------------------------------------------------- keys

  // One entry for each key: place, size, what is printed on it and what it types.
  const KEYS = (() => {
    const rows = [
      ['QWERTYUIOP', '0123()_-+@'],
      ['ASDFGHJKL<', '*456/:#\'" '],
      ['~ZXCVBNM^>', ' 789?!,.  '],               // ~ alt, ^ sym, < backspace, > enter
    ];
    const names = { '~': 'alt', '^': 'sym', '<': 'backspace', '>': 'enter' };
    const keys = [];
    rows.forEach(([letters, symbols], row) => [...letters].forEach((c, i) => keys.push({
      name: names[c] || c.toLowerCase(), letter: names[c] ? '' : c, symbol: symbols[i].trim(),
      x: (i - 4.5) * 6.87, y: 83 + 7.7 * row + 3.325, w: 6.72, h: 6.65, left: i < 5,
    })));
    [['shift', -30.25], ['home', -22.05], ['back', -13.85], ['space', 0],
      ['recents', 13.85], ['fn', 22.05], ['shift-right', 30.25]].forEach(([name, x]) => keys.push({
      name, letter: '', symbol: '', x, y: 109.425, w: name === 'space' ? 19.35 : 8.05, h: 6.65, left: x < 0,
    }));
    return keys;
  })();
  const keyIndex = (name) => KEYS.findIndex((k) => k.name === name);

  // The keys that are pressed to write a character: the letter alone, or alt with a symbol.
  function keysFor(char) {
    if (char === '\n') return [keyIndex('enter')];
    if (char === ' ') return [keyIndex('space')];
    const letter = KEYS.findIndex((k) => k.letter && k.letter === char.toUpperCase());
    if (letter >= 0) return char === char.toUpperCase() ? [letter, keyIndex('shift')] : [letter];
    const symbol = KEYS.findIndex((k) => k.symbol === char);
    return symbol >= 0 ? [symbol, keyIndex('alt')] : [keyIndex('sym')];
  }

  // ---------------------------------------------------------------- drawings: labels, display, shadow

  function canvas2d(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    return canvas.getContext('2d');
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // Prints one key. The origin is its upper left corner, the unit is a millimetre.
  function drawLabel(g, key) {
    const { w, h, name, letter, symbol, left } = key;
    const text = (s, x, y, size, weight = 400, stretch = 1) => {
      g.save();
      g.translate(x, y); g.scale(stretch, 1);
      g.font = `${weight} ${size}px Arial, Helvetica, "Liberation Sans", Roboto, sans-serif`;
      g.fillText(s, 0, size * 0.358);              // centres capitals on y
      g.restore();
    };
    const line = (...points) => {
      g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.stroke();
    };
    g.textAlign = 'center'; g.lineJoin = 'round'; g.lineCap = 'round';

    if (letter) {
      const at = left ? ('QA'.includes(letter) ? 0.48 : 0.57) : (letter === 'I' ? 0.33 : 0.43);
      text(letter, w * at, h * 0.67, 2.95);
      if (/\d/.test(symbol)) return text(symbol, w * (symbol === '0' ? 0.37 : 0.23), h * 0.29, 1.6, 700, 1.25);
      const x = { '*': 0.37, '@': 0.6 }[symbol] || (left ? 0.21 : 0.8);
      const y = { _: 0.32, ',': 0.33, '.': 0.36, '*': 0.38, "'": 0.36, '"': 0.36, '-': 0.26 }[symbol] || 0.29;
      return text(symbol, w * x, h * y, ',.\'"*'.includes(symbol) ? 2.6 : 2.05);
    }

    g.translate(w / 2, h / 2);
    g.lineWidth = 0.27;
    switch (name) {
      case 'alt': case 'sym': case 'fn': return text(name, 0, 0.1, name === 'fn' ? 2.5 : 2.2);
      case 'shift': case 'shift-right':
        line([0, -1.35], [1.15, -0.2], [0.55, -0.2], [0.55, 0.65], [-0.55, 0.65], [-0.55, -0.2], [-1.15, -0.2]);
        return line([-0.6, 1.15], [0.6, 1.15]);
      case 'home': g.beginPath(); g.arc(0, 0, 0.98, 0, 7); return g.stroke();
      case 'back': return line([0.8, -1], [0.8, 1], [-0.95, 0]);
      case 'recents': return line([-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]);
      case 'backspace':
        line([-1.35, 0], [-0.55, -0.95], [1.35, -0.95], [1.35, 0.95], [-0.55, 0.95]);
        line([-0.05, -0.42], [0.75, 0.42]);
        return line([0.75, -0.42], [-0.05, 0.42]);
      case 'enter':
        g.beginPath(); g.moveTo(1.2, -0.75); g.lineTo(1.2, 0.25); g.lineTo(-0.5, 0.25); g.stroke();
        g.beginPath(); g.moveTo(-1.4, 0.25); g.lineTo(-0.4, -0.4); g.lineTo(-0.4, 0.9); return g.fill();
      case 'space': return g.fillRect(-2.4, h * 0.15, 4.8, 0.36);
    }
  }

  // The outline of a key, inset by d; the outer lower corner of the shift keys is round.
  function keyPath(g, { w, h, name }, d) {
    const r = Math.max(0.1, 4.6 - d), left = name === 'shift' ? r : 0.1, right = name === 'shift-right' ? r : 0.1;
    g.beginPath(); g.moveTo(d, d); g.lineTo(w - d, d);
    g.arcTo(w - d, h - d, d, h - d, right); g.arcTo(d, h - d, d, d, left);
    g.closePath(); g.fill();
  }

  // One picture of the whole keyboard field, laid over plate and keys.
  // Red: the labels. Green: the light that spills around them. Blue: how much light reaches the place.
  function drawKeyboard() {
    const g = canvas2d(ATLAS.w, ATLAS.h), S = ATLAS.scale;
    const inMillimetres = (key) => g.setTransform(S, 0, 0, S,
      (key.x - key.w / 2 + PLATE.w / 2) * S, (key.y - key.h / 2 - PLATE.top) * S);
    g.fillStyle = '#00f'; g.fillRect(0, 0, ATLAS.w, ATLAS.h);
    KEYS.forEach((key) => {                       // the dark gap around each key
      inMillimetres(key);
      g.shadowColor = '#000'; g.shadowBlur = 0.5 * S; g.fillStyle = '#000';
      keyPath(g, key, -0.12);
    });
    g.shadowColor = 'transparent';
    KEYS.forEach((key) => {
      inMillimetres(key);
      [[0.02, '#009'], [0.12, '#00d'], [0.3, '#00f']].forEach(([d, color]) => {
        g.fillStyle = color; keyPath(g, key, d);
      });
    });
    g.globalCompositeOperation = 'lighter';
    KEYS.forEach((key) => {
      inMillimetres(key);
      g.fillStyle = g.strokeStyle = '#f00';
      g.save(); drawLabel(g, key); g.restore();
      // Only the shadow of this copy falls on the canvas: a blur that every browser knows.
      g.fillStyle = g.strokeStyle = '#0f0';
      g.shadowColor = '#0f0'; g.shadowOffsetX = 2 * ATLAS.w;
      g.translate(-2 * PLATE.w, 0);
      [0.5, 1.7].forEach((blur) => { g.shadowBlur = blur * S; g.save(); drawLabel(g, key); g.restore(); });
      g.shadowColor = 'transparent'; g.shadowOffsetX = 0;
    });
    return g.canvas;
  }

  // The time in the visitor's zone, with 12 or 24 hours as set there, and the date in the language of the page.
  const { hour12 } = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
  const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hourCycle: hour12 ? 'h12' : 'h23' });
  const calendar = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const time = () => clock.formatToParts().filter((p) => /hour|minute/.test(p.type)).map((p) => p.value).join(':');

  function drawTime(g, font, x, y) {               // in the status bar
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `500 34px ${font}`; g.fillText(time(), x, y);
  }

  function drawHome(g, font, picture, withTime) {
    g.drawImage(picture, 0, 0, SCREEN.px, SCREEN.py);
    if (!withTime) return;
    drawTime(g, font, 140, 73);
    g.textAlign = 'center';
    g.fillStyle = '#a8f0fa'; g.font = `300 164px ${font}`; g.fillText(time(), SCREEN.px / 2, 505);
    g.fillStyle = '#fff'; g.font = `400 32px ${font}`; g.fillText(calendar.format(), SCREEN.px / 2, 558);
  }

  function drawStatusBar(g, font) {
    drawTime(g, font, 152, 93);
    g.strokeStyle = '#fff';
    g.beginPath(); g.moveTo(906, 94); g.arc(906, 94, 34, rad(-135), rad(-45)); g.closePath(); g.fill();   // Wi-Fi
    roundRect(g, 954, 64, 50, 28, 8); g.lineWidth = 4; g.stroke();                                        // battery
    roundRect(g, 960, 70, 32, 16, 3); g.fill(); g.fillRect(1008, 72, 4, 12);
  }

  function drawNote(g, font, text) {
    const { px, py } = SCREEN, left = 72, step = 92, rows = 9;
    g.fillStyle = '#17131a'; g.fillRect(0, 0, px, py);
    drawStatusBar(g, font);
    g.fillStyle = '#cbb9d2'; g.textAlign = 'left'; g.font = `500 46px ${font}`; g.fillText('Note', left, 220);
    // Breaks the text into lines, at a space where there is one.
    g.font = `400 68px ${font}`;
    const lines = [];
    text.split('\n').forEach((paragraph) => {
      let line = '';
      for (const char of paragraph) {
        if (g.measureText(line + char).width > px - 2 * left) {
          const cut = char === ' ' ? line.length : line.lastIndexOf(' ') + 1 || line.length;
          lines.push(line.slice(0, cut)); line = line.slice(cut);
        }
        line += char;
      }
      lines.push(line);
    });
    g.fillStyle = '#fff';
    const shown = lines.slice(-rows);
    shown.forEach((line, i) => g.fillText(line, left, 330 + i * step));
    g.fillStyle = '#ff8a3c';                       // the cursor
    g.fillRect(left + g.measureText(shown.at(-1)).width + 5, 330 + (shown.length - 1) * step - 58, 5, 74);
  }

  function drawCameraHole(g) {
    [[41, '#000'], [24, '#0b0d16'], [14, '#05060a']].forEach(([r, color]) => {
      g.fillStyle = color; g.beginPath(); g.arc(80, 80, r, 0, 7); g.fill();
    });
  }

  // The shadow on the ground, seen from above: a wide soft one and a dark one where the phone stands.
  function drawShadow() {
    const g = canvas2d(512, 256), S = 512 / 200;   // 200 x 100 mm
    g.shadowOffsetX = 1024;
    [[34, 0.28, 0], [18, 0.32, 0], [7, 0.45, 1]].forEach(([blur, alpha, inset]) => {
      g.shadowBlur = blur * S / 2; g.shadowColor = `rgba(0,0,0,${alpha})`;
      g.fillRect(256 - (W / 2 - inset) * S - 1024, 128 - (T / 2 - inset) * S, (W - 2 * inset) * S, (T - 2 * inset) * S);
    });
    return g.canvas;
  }

  // ---------------------------------------------------------------- shape

  // Points of a rectangle with round corners, counterclockwise, each with its outward normal.
  // r is one radius or [upper right, upper left, lower left, lower right].
  function outline(w, h, r, inset = 0, steps = 10) {
    const radii = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.min(v, w / 2, h / 2)), points = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], corner) => {
      const radius = Math.max(radii[corner] - inset, 0);
      for (let i = 0; i <= steps; i++) {
        const a = (corner + i / steps) * Math.PI / 2, nx = Math.cos(a), ny = Math.sin(a);
        points.push({ x: sx * (w / 2 - inset - radius) + nx * radius, y: sy * (h / 2 - inset - radius) + ny * radius, nx, ny });
      }
    });
    return points;
  }

  // A quarter round for the profile of a solid: from the side wall up to the front.
  const rounded = (size, z, depth = size) => [0, 1, 2, 3, 4].map((i) => {
    const a = i * Math.PI / 8;
    return [size * (1 - Math.cos(a)), z - depth + depth * Math.sin(a)];
  });

  // Collects triangles; one builder becomes one mesh, and so one draw call.
  function builder(THREE) {
    const position = [], normal = [], color = [], key = [];
    const tint = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), place = new THREE.Matrix4();
    let id = -1;
    const vertex = (p) => {
      v.set(p.x, p.y, p.z).applyMatrix4(place); n.set(p.nx, p.ny, p.nz).transformDirection(place);
      position.push(v.x, v.y, v.z); normal.push(n.x, n.y, n.z); color.push(tint.r, tint.g, tint.b); key.push(id);
    };
    const fan = (points) => { for (let i = 2; i < points.length; i++) [points[0], points[i - 1], points[i]].forEach(vertex); };
    const strip = (a, b) => a.forEach((_, i) => {   // closes the ring from a to b
      const j = (i + 1) % a.length;
      [a[i], a[j], b[j], a[i], b[j], b[i]].forEach(vertex);
    });
    return {
      color(hex) { tint.set(hex); return this; },
      key(index) { id = index; return this; },
      // Moves what follows to a side of the phone. The local z axis points outwards.
      on(side, x, y, z = 0) {
        const c = { front: [1, 0, 0, 0, 1, 0, 0, 0, 1], back: [-1, 0, 0, 0, 1, 0, 0, 0, -1],
          right: [0, 1, 0, 0, 0, 1, 1, 0, 0], left: [0, -1, 0, 0, 0, 1, -1, 0, 0],
          top: [-1, 0, 0, 0, 0, 1, 0, 1, 0], bottom: [1, 0, 0, 0, 0, 1, 0, -1, 0] }[side];
        place.set(c[0], c[3], c[6], x, c[1], c[4], c[7], H / 2 - y, c[2], c[5], c[8], z, 0, 0, 0, 1);
        return this;
      },
      // A solid with the outline w, h, r. The profile lists [inset, height] from the back to the front.
      solid(w, h, r, profile, closedBack = false) {
        const slope = profile.slice(1).map(([d, z], i) => {
          const dx = d - profile[i][0], dz = z - profile[i][1], l = Math.hypot(dx, dz) || 1;
          return [dz / l, dx / l];
        });
        const ring = ([d, z], [out, up]) => outline(w, h, r, d).map((p) => ({ ...p, z, nx: p.nx * out, ny: p.ny * out, nz: up }));
        slope.forEach((s, i) => {
          // Shares the normal with the next part unless there is a sharp edge between them.
          const joined = (t) => (t && s[0] * t[0] + s[1] * t[1] > 0.75 ? [s[0] + t[0], s[1] + t[1]] : s);
          strip(ring(profile[i], joined(slope[i - 1])), ring(profile[i + 1], joined(slope[i + 1])));
        });
        fan(ring(profile.at(-1), [0, 1]));
        if (closedBack) fan(ring(profile[0], [0, -1]).reverse());
        return this;
      },
      // The top of a key is the lowest of some planes z = ax + by + c, with soft creases where they meet.
      facets(shape, planes, base) {
        const soft = 0.05, edge = 0.16, tiny = 1e-6;
        const at = ([a, b, c], p) => a * p.x + b * p.y + c;
        const lowest = (p) => Math.min(...planes.map((f) => at(f, p)));
        const surface = (p) => {
          const z = lowest(p); let nx = 0, ny = 0, nz = 0;
          planes.forEach((f) => {
            const share = Math.max(0, 1 - (at(f, p) - z) / soft), l = Math.hypot(f[0], f[1], 1);
            nx -= share * f[0] / l; ny -= share * f[1] / l; nz += share / l;
          });
          const dome = 0.03;                       // the faces are almost flat; a hint of a dome keeps the light alive
          return { x: p.x, y: p.y, z, nx: nx + dome * p.x * nz, ny: ny + dome * p.y * nz, nz };
        };
        // Cuts a polygon along f = 0. Keeps the part above, or everything with the new corners.
        const cut = (polygon, f, keepAll) => polygon.flatMap((p, i) => {
          const q = polygon[(i + 1) % polygon.length], a = f(p), b = f(q), out = keepAll || a > -tiny ? [p] : [];
          if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > tiny) {
            const t = a / (a - b), mix = (k) => p[k] + (q[k] - p[k]) * t;
            out.push({ x: mix('x'), y: mix('y'), nx: mix('nx'), ny: mix('ny') });
          }
          return out;
        });
        const gap = (i, j, d) => (p) => at(planes[j], p) - at(planes[i], p) - d;
        let rim = outline(...shape, edge, 5);
        planes.forEach((_, i) => planes.forEach((__, j) => { if (i !== j) [0, soft].forEach((d) => { rim = cut(rim, gap(i, j, d), true); }); }));
        planes.forEach((_, i) => {
          const others = planes.map((__, j) => j).filter((j) => j !== i);
          const flat = others.reduce((polygon, j) => cut(polygon, gap(i, j, soft)), rim);
          fan(flat.map(surface));
          others.forEach((j) => {                  // the soft part next to plane j
            let crease = cut(cut(rim, gap(i, j, 0)), (p) => -gap(i, j, soft)(p));
            others.forEach((m) => { if (m !== j) crease = cut(crease, gap(j, m, 0)); });
            fan(crease.map(surface));
          });
        });
        const ring = (drop, z) => rim.map((p) => ({ x: p.x + p.nx * edge, y: p.y + p.ny * edge, z: z ?? lowest(p) - drop, nx: p.nx, ny: p.ny, nz: 0 }));
        strip(ring(edge), rim.map(surface));
        strip(ring(0, base), ring(edge));
        return this;
      },
      geometry(uv) {
        const g = new THREE.BufferGeometry(), set = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
        set('position', position, 3); set('normal', normal, 3); set('color', color, 3); set('key', key, 1);
        const at = []; for (let i = 0; i < position.length; i += 3) at.push(...uv(position[i], H / 2 - position[i + 1]));
        set('uv', at, 2);
        return g;
      },
    };
  }

  // Frame, back and side keys go to b. Openings and joints go to dark: black shapes that lie on the surface.
  function metalParts(b, dark) {
    const front = rounded(0.75, FRONT), back = rounded(0.75, FRONT).map(([d, z]) => [d, -z]).reverse();
    b.on('front', 0, H / 2).color(COLOR.frame).solid(W, H, 8.9, [...back, ...front], true);
    // The back plate behind a hairline.
    dark.on('back', 0, H / 2, -FRONT).solid(W - 1.7, H - 1.7, 8.1, [[0, 0], [0, 0.01]]);
    b.on('back', 0, H / 2, -FRONT).color(COLOR.back).solid(W - 2.1, H - 2.1, 7.9, [[0, 0], ...rounded(0.12, 0.05, 0.04)]);

    const sideX = (side) => ({ right: W / 2, left: -W / 2 })[side];
    // The antenna stripes.
    b.color(COLOR.stripe);
    [['right', 20.7], ['right', 42.7], ['right', 86.7], ['left', 11.3], ['left', 58.7], ['left', 86.7],
      ['top', 0, 22.5], ['bottom', H, -25.7], ['bottom', H, 25.7]].forEach(([side, y, x]) => {
      b.on(side, x ?? sideX(side), y).solid(1.4, T - 1.3, 0.05, [[0, -0.02], [0, 0.015]]);
    });

    // Side keys: a joint and a pill.
    const pill = (side, y, length, width, height, color, z = 0) => {
      dark.on(side, sideX(side), y, z).solid(length + 0.4, width + 0.4, 9, [[0, 0], [0, 0.012]]);
      b.on(side, sideX(side), y, z).color(color).solid(length, width, 9, [[0, 0], ...rounded(0.35, height, Math.min(height, 0.35))]);
    };
    pill('right', 57.1, 12.6, 3.5, 0.18, COLOR.frame);
    pill('right', 76.45, 8.5, 3.4, 0.55, COLOR.side);
    pill('left', 40.1, 20, 3.5, 0.6, COLOR.frame);
    pill('left', 73.2, 20.6, 3.7, 0.03, COLOR.frame, 2.4);

    const hole = (side, x, y, z, w, h) => dark.on(side, x, y, z).solid(w, h, 9, [[0, 0], [0, 0.04]]);
    hole('right', W / 2, 27.5, 0, 1, 1);
    hole('left', -W / 2, 64.6, 2.4, 0.9, 0.9);
    for (let i = 0; i < 5; i++) hole('top', -9.2 - 2.4 * i, 0, 0, 1.5, 2.7);   // loudspeaker
    hole('top', 1.6, 0, -0.6, 3.4, 3.4);                                       // infrared
    // USB: a lip around the opening, and the tongue inside.
    b.on('bottom', 0, H).color(COLOR.frame).solid(10, 4.4, 9, [[0, 0], [0.12, 0.06], [0.55, -0.4]]);
    hole('bottom', 0, H, 0, 9.1, 3.4);
    b.color(0x3a3b42).solid(6.6, 0.8, 0.3, [[0, 0], [0, 0.05]]);

    // The raised camera area with the rings of the lenses and the lamp.
    dark.on('back', 0, 19.1, -FRONT).solid(62, 24.3, 3.6, [[0, 0], [0, 0.06]]);
    b.on('back', 0, 19.1, -FRONT).color(COLOR.frame).solid(61.5, 23.8, 3.3, [[0, 0], ...rounded(0.35, 2.65)]);
    [18.6, 5].forEach((x) => b.on('back', x, 19.2, -FRONT - 2.72).color(0x1d2b4a).solid(8.5, 8.5, 9, [[0, 0], [0.1, 0.12], [1.45, -0.1], [1.5, 0]]));
    b.on('back', -23.1, 19.2, -FRONT - 2.72).color(0x16233f).solid(6.7, 6.7, 9, [[0, 0], [0.1, 0.1], [1.2, 0]]);
  }

  // Everything that is black and glossy, and the glass of the lenses.
  function glassParts(b) {
    b.on('front', 0, 41.4, FRONT).color(0x020203).solid(73, 80.8, 8, [[0, 0], ...rounded(0.3, 0.22, 0.2)]);
    b.on('back', 0, 19.1, -FRONT - 2.66).solid(60.1, 22.4, 2.7, [[0, 0], [0.15, 0.05]]);
    [18.6, 5].forEach((x) => {
      b.on('back', x, 19.2, -FRONT - 2.75).color(0x010102).solid(5.6, 5.6, 9, [[0, 0], [0.3, 0.12], [0.9, 0.24], [1.2, 0.27]]);
      b.color(0x0b1330).solid(3.2, 3.2, 9, [[0, 0.27], [0.6, 0.33], [0.9, 0.35]]);
      b.color(0x000000).solid(1.4, 1.4, 9, [[0, 0.35], [0.3, 0.37]]);
    });
    b.on('back', -23.1, 19.2, -FRONT - 2.75).color(0x8a8264).solid(4.1, 4.1, 9, [[0, 0], [0.2, 0.1], [0.8, 0.2], [1.6, 0.25]]);
    return b;
  }

  // The plate, the bars between the rows, and the keys.
  function keyboardParts(b) {
    const middle = PLATE.top + PLATE.h / 2, corners = [1.9, 1.9, 8, 8];
    b.key(-1).color(COLOR.black).on('front', 0, middle, FRONT).solid(PLATE.w + 0.4, PLATE.h + 0.4, corners.map((r) => r + 0.2), [[0, 0], [0, 0.01]]);
    b.color(COLOR.keys).solid(PLATE.w, PLATE.h, corners, [[0, 0], ...rounded(0.16, 0.12, 0.12)]);
    [90.175, 97.875, 105.575].forEach((y) => b.on('front', 0, y, FRONT).solid(PLATE.w - 0.1, 0.72, 0.1, [[0, 0], ...rounded(0.22, 0.42)]));

    KEYS.forEach((key, index) => {
      const { x, y, w, h, name, left } = key;
      b.key(index).on('front', x, y, FRONT);
      let planes;
      if (name === 'space') {
        const s = 0.55;                            // slope of the three bevels
        planes = [[0, 0, 1], [s, s * 1.1 / h, 1 + s * (w / 2 - 1.65)], [-s, s * 1.1 / h, 1 + s * (w / 2 - 1.65)], [0, s, 1 + s * (h / 2 - 1)]];
      } else {
        // The large face rises towards the middle of the phone; behind a slanted crease a narrow one falls.
        const fall = 0.4, rise = 0.6 / (w - 0.6), low = 0.45;
        const x1 = w / 2 - 2.05, x2 = w / 2 - 0.6, z1 = low + rise * (x1 + w / 2), z2 = low + rise * (x2 + w / 2);
        const b2 = (z2 - z1 + fall * (x2 - x1)) / -h;
        planes = [[rise, 0, low + rise * w / 2], [-fall, b2, z1 + fall * x1 - b2 * h / 2]];
        if (!left) planes.forEach((f) => { f[0] = -f[0]; });
      }
      const r = 0.3, large = 4.6;
      const shape = [w, h, [r, r, name === 'shift' ? large : r, name === 'shift-right' ? large : r]];
      b.facets(shape, planes, -0.2);
      if (key.letter === 'D') b.on('front', x + w * 0.2, y - h * 0.2, FRONT + 0.9).solid(0.6, 0.6, 9, [[0, 0], [0.06, 0.12], [0.2, 0.2]]);
    });
    b.key(-1).color(COLOR.black).on('front', 20.6, 114.3, FRONT).solid(1.2, 1.2, 9, [[0, 0.1], [0, 0.13]]);
    return b;
  }

  // ---------------------------------------------------------------- light

  // A studio in code: a dark room with a few lamps, used for the reflections and the soft light.
  function studio(THREE, renderer) {
    const room = new THREE.Scene();
    const lamp = (x, y, z, w, h, strength, tint = 0xffffff, slant = 0) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(strength), side: THREE.DoubleSide }));
      mesh.position.set(x, y, z); mesh.lookAt(0, 0, 0); mesh.rotateZ(slant); room.add(mesh);
    };
    room.background = new THREE.Color(0x76808c);        // the walls; they keep the metal from going black
    lamp(-7, 6, 5, 6, 6, 10);                      // the large soft key light, left and above
    lamp(8, 2, 1, 1.8, 9, 12, 0xfff1e6);           // rim light on the right
    lamp(-9, 3, 0, 1.6, 7, 12, 0xe8ecff);          // from the left: the narrow facets of the right keys
    lamp(-0.8, 4.6, 9, 1.2, 6, 10);                // from the front: the narrow facets of the left keys
    lamp(0, 9, -1, 9, 3, 6);                       // from above
    lamp(-7.6, 0.9, 5.9, 0.3, 6, 3, 0xffffff, -0.7); // a narrow slanted reflection on the glass at rest
    lamp(4, 3, -8, 7, 6, 4);                       // for the back
    lamp(0, -7, 2, 12, 8, 0.6, 0xc4d4e2);          // the bright ground gives back a little of its colour
    const generator = new THREE.PMREMGenerator(renderer);
    const target = generator.fromScene(room, 0.02);
    generator.dispose();
    room.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return target;
  }

  // ---------------------------------------------------------------- the live phone

  function start(THREE, element, canvas, context, home, onLost) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fixed = still !== null;
    const font = getComputedStyle(element).fontFamily || 'sans-serif';
    const listeners = new AbortController(), signal = listeners.signal;
    const trash = [];                              // everything that holds memory of the graphics card
    const keep = (thing) => { trash.push(thing); return thing; };

    const renderer = keep(new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true }));
    renderer.debug.onShaderError = () => { throw new Error('shader'); };
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0, 0);

    const texture = (source, colour) => {
      const t = keep(new THREE.CanvasTexture(source));
      t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return t;
    };

    const scene = new THREE.Scene(), phone = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(18, 1, 100, 2000);
    scene.add(phone);
    scene.environment = keep(studio(THREE, renderer)).texture;
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-5, 6, 7);
    scene.add(sun);

    const add = (geometry, material) => {
      const mesh = new THREE.Mesh(keep(geometry), keep(material));
      phone.add(mesh);
      return mesh;
    };
    const noMap = () => [0, 0];
    const metal = builder(THREE), dark = builder(THREE);
    metalParts(metal, dark);
    add(dark.geometry(noMap), new THREE.MeshBasicMaterial({ color: COLOR.black }));
    add(metal.geometry(noMap), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.42 }));
    add(glassParts(builder(THREE)).geometry(noMap), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, envMapIntensity: 0.5 }));

    // The keys. The picture of the keyboard gives the light; "press" says how far each key is down.
    const press = new Float32Array(KEYS.length), goal = new Float32Array(KEYS.length);
    const keyMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMapIntensity: 1.4, emissive: 0xffffff, emissiveMap: texture(drawKeyboard()) });
    keyMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.press = { value: press };
      shader.vertexShader = `attribute float key; uniform float press[${KEYS.length}]; varying float vPress;\n` + shader.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vPress = key < 0.0 ? 0.0 : press[int(key + 0.5)];
          transformed.z -= vPress * ${TRAVEL};`);
      shader.fragmentShader = 'varying float vPress;\n' + shader.fragmentShader
        .replace('#include <emissivemap_fragment>', `
          vec3 print = texture2D(emissiveMap, vEmissiveMapUv).rgb;
          totalEmissiveRadiance = vec3(0.96, 0.98, 1.0) * (print.r * (1.6 + 2.0 * vPress) + print.g * (0.35 + 0.4 * vPress));`)
        .replace('#include <aomap_fragment>', `
          reflectedLight.indirectDiffuse *= print.b; reflectedLight.indirectSpecular *= print.b;
          reflectedLight.directDiffuse *= print.b; reflectedLight.directSpecular *= print.b;`);
    };
    add(keyboardParts(builder(THREE)).geometry((x, y) => [(x + PLATE.w / 2) / PLATE.w, 1 - (y - PLATE.top) * ATLAS.scale / ATLAS.h]), keyMaterial);

    // The display: it glows, and the glass above it mirrors the studio.
    const display = canvas2d(SCREEN.px, SCREEN.py), displayTexture = texture(display.canvas, true);
    const lit = builder(THREE).on('front', 0, SCREEN.y, FRONT + 0.24).color(0).solid(SCREEN.w, SCREEN.h, SCREEN.r, [[0, 0], [0, 0.005]]);
    add(lit.geometry((x, y) => [x / SCREEN.w + 0.5, 0.5 - (y - SCREEN.y) / SCREEN.h]),
      new THREE.MeshStandardMaterial({ color: 0, roughness: 0.06, envMapIntensity: 0.5, emissive: 0xffffff, emissiveMap: displayTexture, toneMapped: false }));

    const nfc = canvas2d(256, 64);
    nfc.fillStyle = nfc.strokeStyle = '#6c6c73'; nfc.lineWidth = 3; nfc.textAlign = 'center';
    nfc.font = '34px Arial, Helvetica, sans-serif'; nfc.fillText('NFC', 128, 44);
    [0, Math.PI].forEach((side) => [52, 66, 80].forEach((r) => { nfc.beginPath(); nfc.arc(128, 32, r, side - 0.32, side + 0.32); nfc.stroke(); }));
    const mark = add(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: texture(nfc.canvas, true), transparent: true }));
    mark.position.set(-9.8, H / 2 - 19.2, -FRONT - 2.72); mark.rotation.y = Math.PI;

    const shadow = add(new THREE.PlaneGeometry(200, 100), new THREE.MeshBasicMaterial({ map: texture(drawShadow(), true), transparent: true, depthWrite: false }));
    shadow.position.y = -H / 2 - 0.1; shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = -1;

    // ---- what the display shows

    let note = null;                               // null while the home screen is shown
    function draw() {
      if (note !== null) drawNote(display, font, note);
      else drawHome(display, font, home, !fixed);
      drawCameraHole(display);
      displayTexture.needsUpdate = true;
      wake();
    }
    let minute = 0;                                // timer of the next minute
    function tick() {
      draw();
      clearTimeout(minute);
      minute = setTimeout(tick, 60000 - Date.now() % 60000 + 20);
    }
    function setNote(text) { note = text === null ? null : text.slice(-2000); draw(); }

    // ---- movement

    const pose = { ...REST }, speed = { yaw: 0, tilt: 0 };
    const lean = { yaw: 0, tilt: 0 };              // turns the phone a little towards the mouse
    if (fixed) {
      const [yaw, tilt] = still.split(',').map(parseFloat);
      pose.yaw = isFinite(yaw) ? rad(yaw) : REST.yaw; pose.tilt = isFinite(tilt) ? rad(tilt) : REST.tilt;
    }
    // Browsers leave WebGL out of their screenshots, so a fixed pose is copied to a plain canvas above.
    const copy = fixed ? canvas2d(1, 1) : null;
    if (copy) { element.append(copy.canvas); canvas.style.visibility = 'hidden'; }

    let grip = null, coast = 0;                    // the pointer that turns the phone; seconds until it returns
    let request = 0, last = 0, visible = true, slow = 0;
    let ratio = 2;                                 // canvas pixels for one of the page: thin lines need two

    // One step in time. Returns whether anything still moves.
    function step(dt) {
      let moving = false;
      for (let i = 0; i < press.length; i++) {
        press[i] += (goal[i] - press[i]) * (1 - Math.exp(-dt * (goal[i] ? 45 : 14)));
        if (Math.abs(goal[i] - press[i]) > 0.004) moving = true; else press[i] = goal[i];
      }
      if (fixed || reduced.matches || grip?.turning) return moving;
      if (coast > 0) {                             // turns on after a swipe
        coast -= dt;
        for (const k of ['yaw', 'tilt']) { pose[k] += speed[k] * dt; speed[k] *= Math.exp(-2.6 * dt); }
        pose.tilt = limitTilt(pose.tilt);
        return true;
      }
      const turns = Math.round((pose.yaw - REST.yaw) / (2 * Math.PI)) * 2 * Math.PI;
      const w = 5.5;                               // a spring without overshoot; nearly there after a second
      for (const [k, to] of [['yaw', REST.yaw + lean.yaw + turns], ['tilt', REST.tilt + lean.tilt]]) {
        speed[k] += (w * w * (to - pose[k]) - 2 * w * speed[k]) * dt;
        pose[k] += speed[k] * dt;
        if (Math.abs(to - pose[k]) + Math.abs(speed[k]) > 0.002) moving = true; else { pose[k] = to; speed[k] = 0; }
      }
      return moving;
    }
    const limitTilt = (t) => Math.min(rad(40), Math.max(rad(1), t));

    function render() {
      phone.rotation.y = pose.yaw;
      const far = camera.userData.distance;
      camera.position.set(0, Math.sin(pose.tilt) * far - 2, Math.cos(pose.tilt) * far);
      camera.lookAt(0, -2, 0);
      renderer.render(scene, camera);
      if (copy) {
        copy.canvas.width = canvas.width; copy.canvas.height = canvas.height;
        copy.drawImage(canvas, 0, 0);
      }
    }
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      // A graphics card that cannot follow gets fewer pixels.
      slow = last && now - last > 40 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && ratio > 1) { ratio = Math.max(1, ratio * 0.75); slow = 0; resize(); }
      const moving = step(dt);
      render();
      last = moving ? now : 0;
      request = moving ? requestAnimationFrame(frame) : 0;
    }
    function wake() {
      if (signal.aborted) return;
      if (fixed) { step(9); render(); } else if (!request && visible && !document.hidden) request = requestAnimationFrame(frame);
    }
    function sleep() { cancelAnimationFrame(request); request = last = 0; }

    const size = {};                               // of the last drawing: the same size must not empty the canvas
    function resize() {
      const w = element.clientWidth, h = element.clientHeight;
      if (!w || !h || (w === size.w && h === size.h && ratio === size.ratio)) return;
      Object.assign(size, { w, h, ratio });
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Far enough away for the whole phone and its shadow, whichever side is shorter.
      const half = Math.tan(rad(camera.fov / 2));
      camera.userData.distance = Math.max(64 / half, 44 / (half * camera.aspect)) + 20;
      camera.updateProjectionMatrix();
      render();                                    // at once: the new size has emptied the canvas
    }

    // ---- typing

    const held = new Map();                        // physical key -> keys of the model
    function hold(source, indices) {
      held.set(source, indices); indices.forEach((i) => { goal[i] = 1; });
      coast = 0;                                   // turn back so that the text can be read
      if (reduced.matches && !fixed) Object.assign(pose, REST);
      wake();
    }
    function release(source) {
      if (!held.delete(source)) return;
      // A little later, because a short tap would be over before it can be seen.
      setTimeout(() => {
        const down = [...held.values()].flat();
        goal.forEach((_, i) => { goal[i] = down.includes(i) ? 1 : 0; });
        wake();
      }, 90);
    }

    canvas.addEventListener('keydown', (e) => {    // only while the phone has the focus
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
      const open = note !== null, char = e.key === 'Enter' ? '\n' : e.key;
      if (e.key === 'Escape') { if (open) setNote(null); return; }
      if (e.key === 'Shift') return hold(e.code, [keyIndex(e.code === 'ShiftRight' ? 'shift-right' : 'shift')]);
      if (e.key === 'Backspace') {
        if (!open) return;
        e.preventDefault(); hold(e.code, [keyIndex('backspace')]);
        return setNote([...note].slice(0, -1).join(''));
      }
      if ([...char].length !== 1) return;
      if (!open && !/[\p{L}\p{N}]/u.test(char)) return;                // only a letter or digit opens the note
      e.preventDefault();
      hold(e.code || char, keysFor(char));
      setNote((note ?? '') + char);
    }, { signal });
    canvas.addEventListener('keyup', (e) => release(e.code || e.key), { signal });
    canvas.addEventListener('blur', () => [...held.keys()].forEach(release), { signal });

    // Keys of the model. Shift and alt count for the next key.
    let modifier = '';
    function tap(index) {
      const { name, letter, symbol } = KEYS[index], used = modifier;
      modifier = '';
      if (name.startsWith('shift') || name === 'alt') modifier = used === name ? '' : name;
      else if (name === 'home' || name === 'back') { if (note !== null) setNote(null); }
      else if (name === 'backspace') { if (note) setNote([...note].slice(0, -1).join('')); }
      else if (name === 'space' || name === 'enter') { if (note !== null) setNote(note + (name === 'space' ? ' ' : '\n')); }
      else if (letter) setNote((note ?? '') + (used === 'alt' ? symbol : used ? letter : letter.toLowerCase()));
    }

    // Which key lies under the pointer: the line of sight meets the plane of the key tops.
    const eye = new THREE.Vector3(), aim = new THREE.Vector3();
    function keyAt(e) {
      const box = canvas.getBoundingClientRect();
      aim.set((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2, 0.5).unproject(camera);
      phone.worldToLocal(aim); phone.worldToLocal(eye.copy(camera.position));
      const plane = FRONT + 0.7;
      if (eye.z <= plane) return -1;               // seen from behind
      aim.sub(eye); eye.addScaledVector(aim, (plane - eye.z) / aim.z);
      return KEYS.findIndex((k) => Math.abs(eye.x - k.x) <= k.w / 2 && Math.abs(H / 2 - eye.y - k.y) <= k.h / 2);
    }

    // ---- pointer

    const quiet = performance.now() + 900;         // no movement while the phone blends in
    function leanTo(x, y) {
      if (performance.now() < quiet) return;
      lean.yaw = rad(16) * x; lean.tilt = rad(6) * y;
      if (!reduced.matches) wake();
    }
    document.documentElement.addEventListener('pointerleave', () => leanTo(0, 0), { signal });
    canvas.style.touchAction = 'pan-y pinch-zoom'; // the browser keeps vertical scrolling and zoom
    canvas.addEventListener('pointerdown', (e) => {
      if (grip || e.button) return;
      const key = keyAt(e);
      grip = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: e.timeStamp, key, turning: false };
      if (key >= 0) hold('pointer', [key]);
    }, { signal });
    addEventListener('pointermove', (e) => {
      if (!grip) {
        if (e.target === canvas) canvas.style.cursor = keyAt(e) < 0 ? 'grab' : 'pointer';
        if (e.pointerType === 'mouse') leanTo(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
        return;
      }
      if (e.pointerId !== grip.id) return;
      if (!grip.turning) {
        if (Math.hypot(e.clientX - grip.startX, e.clientY - grip.startY) < 7) return;
        grip.turning = true; speed.yaw = speed.tilt = 0;
        canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
        release('pointer');
      }
      const turn = Math.PI / Math.max(300, element.clientWidth), dt = Math.max(1, e.timeStamp - grip.time) / 1000;
      const by = { yaw: (e.clientX - grip.x) * turn, tilt: e.pointerType === 'mouse' ? (e.clientY - grip.y) * turn * 0.6 : 0 };
      for (const k of ['yaw', 'tilt']) { pose[k] += by[k]; speed[k] += (by[k] / dt - speed[k]) * 0.4; }
      pose.tilt = limitTilt(pose.tilt);
      Object.assign(grip, { x: e.clientX, y: e.clientY, time: e.timeStamp });
      wake();
    }, { signal });
    const letGo = (e) => {
      if (e.pointerId !== grip?.id) return;
      const { turning, key, time } = grip;
      grip = null;
      if (turning) {
        if (e.timeStamp - time > 80) speed.yaw = speed.tilt = 0;       // held still before letting go
        coast = 1.8;
      } else if (key >= 0) {
        release('pointer');
        if (e.type === 'pointerup') tap(key);
      }
      canvas.style.cursor = 'grab';
      wake();
    };
    addEventListener('pointerup', letGo, { signal });
    addEventListener('pointercancel', letGo, { signal });

    // ---- life

    const sizes = new ResizeObserver(resize), views = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake(); else sleep();
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : tick()), { signal });
    reduced.addEventListener('change', wake, { signal });
    function stop() {
      sleep(); clearTimeout(minute); listeners.abort(); sizes.disconnect(); views.disconnect();
      trash.forEach((thing) => thing.dispose());
      canvas.remove(); copy?.canvas.remove();
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); onLost(); }, { signal });

    try {
      resize();
      tick();
      if (camera.userData.distance) render();      // an error of the shader shows here, before the picture goes
    } catch (error) { stop(); throw error; }
    sizes.observe(element); views.observe(element);
  }

  // ---------------------------------------------------------------- mount

  const element = document.getElementById('phone');
  let attempts = 3;                                // the graphics card can take the picture away

  async function mount() {
    if (!element || !attempts--) return;
    const canvas = document.createElement('canvas');
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power',
        preserveDrawingBuffer: still !== null, failIfMajorPerformanceCaveat: still === null });
      if (!context) return;
      const home = new Image();
      home.src = element.dataset.home;
      const letters = document.fonts.load(`300 1em ${getComputedStyle(element).fontFamily}`).catch(() => {});
      const [THREE] = await Promise.all([import(THREE_URL), home.decode(), letters]);
      canvas.tabIndex = 0;
      canvas.setAttribute('role', 'application');
      canvas.setAttribute('aria-label', 'Live drawing of the phone. Letters that you type appear on its display, Escape clears them.');
      element.append(canvas);
      start(THREE, element, canvas, context, home, () => { element.classList.remove('live'); setTimeout(mount, 1000); });
      // Two frames later the first drawing has reached the page, and site.css can blend it in.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      if (canvas.isConnected) element.classList.add('live');
    } catch (error) {
      canvas.remove();
      console.info('The live phone is not available:', error.message);
    }
  }

  // After the page itself, because the first drawing takes a moment.
  if (still !== null) mount();
  else addEventListener('load', () => (window.requestIdleCallback || setTimeout)(mount));
})();
