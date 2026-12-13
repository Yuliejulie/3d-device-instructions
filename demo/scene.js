"use strict";

const scene = (() => {
  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const faces = [
    { axis: 0, sign: -1, shade: .64 }, { axis: 0, sign: 1, shade: .8 },
    { axis: 1, sign: -1, shade: .55 }, { axis: 1, sign: 1, shade: 1 },
    { axis: 2, sign: -1, shade: .82 }, { axis: 2, sign: 1, shade: .93 }
  ];
  let yaw = 0;
  let pitch = .36;
  let zoom = 1;
  let surfaces = [];

  function project([x, y, z]) {
    const horizontal = x * Math.cos(yaw) - z * Math.sin(yaw);
    const depth = z * Math.cos(yaw) + x * Math.sin(yaw);
    return [
      410 + horizontal * zoom,
      267 - (y * Math.cos(pitch) - depth * Math.sin(pitch)) * zoom,
      depth * Math.cos(pitch) + y * Math.sin(pitch)
    ];
  }

  function box(center, size, color, label) {
    for (const { axis, sign, shade } of faces) {
      const normal = [0, 0, 0];
      normal[axis] = sign;
      if (project(normal)[2] <= 0.001) continue;
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const point = [...center];
        point[axis] += sign * size[axis] / 2;
        point[u] += a * size[u] / 2;
        point[v] += b * size[v] / 2;
        return project(point);
      });
      const depth = corners.reduce((sum, point) => sum + point[2] / 4, 0);
      surfaces.push({ corners, depth, shade, color, label: axis === 2 ? label : null });
    }
  }

  function line(points, color, width, dashed = false, arrow = false) {
    if (!ctx) return;
    const projected = points.map(project);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.setLineDash(dashed ? [8, 8] : []);
    ctx.beginPath();
    projected.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    if (arrow) {
      const [x, y] = projected.at(-1);
      const [previousX, previousY] = projected.at(-2);
      const angle = Math.atan2(y - previousY, x - previousX);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (const delta of [-.55, .55]) ctx.lineTo(x - 16 * Math.cos(angle + delta), y - 16 * Math.sin(angle + delta));
      ctx.fill();
    }
    ctx.restore();
  }

  function router(state, step, phase) {
    box([20, 0, 0], [305, 46, 155], "#2a3346");
    box([20, 25, 0], [300, 6, 149], "#303c53");
    for (let x = -115; x <= 155; x += 18) box([x, 29, 10], [5, 2, 101], "#192438");
    for (const [x, z] of [[-130, 47], [-105, -70], [145, -70], [170, 47]]) {
      box([x, 79, z], [11, 120, 10], "#222c40");
    }
    box([141, 0, -79], [15, 15, 5], "#0f172a");
    box([113, 0, -79], [17, 15, 5], "#151c25");
    box([72, 0, -79], [25, 15, 5], "#56758f");
    box([29, 0, -79], [25, 19, 5], "#17a2ff");
    for (const x of [0, -28, -56, -84]) box([x, 0, -79], [20, 17, 5], "#f8bd46");
    box([-108, 0, -79], [15, 15, 5], "#101e33");
    for (const [i, on] of [state.power, state.wifi, state.wifi, false].entries()) {
      box([-35 + i * 31, 14, 79], [13, 6, 4], on ? "#70f9ac" : "#59677f");
    }
    if (step === 0) {
      box([232, -19, 10], [56, 68, 14], "#f5f7fb");
      box([232, -19, 19], [21, 17, 5], "#516582", "RJ45");
    }
    if (step === 1 && !state.plug) box([190, -79, -108], [54, 35, 40], "#3c465b");
    if (step === 2) box([20, -25, -5], [180, 5, 90], "#f3f5f6");
    return () => {
      if (step === 0) {
        const end = state.port === "wan" ? [29, 0, -84] : state.port === "lan" ? [-50, 0, -84] : [70, -51, -117];
        const start = state.socket ? [[232, -19, 22], [210, -83, -40]] : [[173, -65, -38]];
        line([...start, [110, -79, -130], end], "#1666c7", 6);
        if (state.port !== "wan") line([end, [end[0] + (29 - end[0]) * phase, end[1] * (1 - phase), -106], [29, -7, -86]], "#185bd5", 3, false, true);
      }
      if (step === 1 && !state.plug) line([[190, -65, -130], [161, -47, -112], [113, -6, -84]], "#185bd5", 4, false, true);
    };
  }

  function conditioner(state, step) {
    box([-52, 69, -71], [316, 291, 17], "#aabdd4");
    box([-52, 69, -60], [280, 253, 6], "#cfe5f5");
    box([-52, 69, -54], [9, 250, 6], "#e9f1fb");
    box([-52, 59, -54], [278, 8, 6], "#e9f1fb");
    box([-52, 0, 0], [275, 160, 112], "#eef1f7");
    box([-52, -13, 58], [243, 103, 6], "#b4c3d6");
    for (let x = -170; x <= 64; x += 9) box([x, -13, 62], [3, 98, 3], "#dbe6f2");
    for (let y = -53; y <= 34; y += 14) box([-52, y, 65], [243, 3, 3], "#dbe6f2");
    box([-90, 53, 58], [150, 25, 7], "#4d647d");
    for (let y = 44; y <= 62; y += 6) box([-90, y, 64], [145, 3, 3], "#8a9eb2");
    box([50, 52, 62], [59, 27, 8], "#233a52", state.on ? (state.mode === "Fan" ? "Fan" : String(state.temp)) : "—");
    box([160, -42, 75], [61, 136, 18], "#333f57");
    for (const y of [-2, -42, -81]) box([160, y, 86], [42, 22, 6], "#627792");
    return () => {
      if (step === 0 && !state.on) {
        line([[160, 26, 83], [73, 52, 68]], "#1666c7", 3, true);
        if (state.blocked) boxMarker();
      }
    };
  }

  function boxMarker() {
    line([[100, 19, 80], [100, 75, 80]], "#995811", 9);
  }

  function draw(model, step, state, angle, phase = 0) {
    if (!ctx) return;
    yaw = angle + (model === "router" && (step === 0 || step === 1 && !state.power) ? Math.PI - .28 : -.28);
    pitch = model === "router" && step === 2 ? -.43 : .36;
    zoom = model === "router" ? 1.31 : step === 0 ? 1.14 : 1.27;
    ctx.clearRect(0, 0, 820, 510);
    ctx.fillStyle = "#b5c7dc";
    ctx.beginPath();
    ctx.ellipse(408, 393, 255, 35, 0, 0, Math.PI * 2);
    ctx.fill();
    surfaces = [];
    const overlay = model === "router" ? router(state, step, phase) : conditioner(state, step);
    surfaces.sort((a, b) => a.depth - b.depth);
    for (const { corners, shade, color, label } of surfaces) {
      ctx.beginPath();
      corners.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = `rgba(0, 12, 31, ${1 - shade})`;
      ctx.fill();
      if (label) {
        ctx.fillStyle = "#f4f9ff";
        ctx.font = "bold 18px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, (corners[0][0] + corners[2][0]) / 2, (corners[0][1] + corners[2][1]) / 2);
      }
    }
    overlay();
  }

  return { canvas, draw, available: Boolean(ctx) };
})();
