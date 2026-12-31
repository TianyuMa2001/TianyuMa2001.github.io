// Route replay. Each string is a recorded run on seed 5800, one letter per tile step
// (from run-*.json). Tile positions are converted to pixels in assets/map.png.
const RUNS = {
  omniscient: "LLLLLLDDDDLLLLLLLLLLLLLLLLLLDDDDDRRRRRRRRRUUUURRRRRRRRRRUUU",
  efficient: "RRRRRDDDDDLLLLLLLLLLLLLLLLLLLLLLLLLLLRRLDLDLLDDRUURRRRRRRRUURRRRRRRRRRUUU",
  traversal: "RRRRRLLLLLLLLLLLLLLLLLUUUUUUUULRUUULLURRDRRRUUUULLULLUUULLLLDDDLRUUURRRRRRRRDDDDDDDDLLLDDDDDDDDDDDDRRRRRRDDDLLLLLLLLLLLLLLLLLLDDDDDRRRRRRRUUUUURRRRRRRRRRRRUU",
  fair: "RRRRRDDDDDLLLLLLLLLLLLLLLLLLLLLLLLLLLLLDDDDRRRRRRLLLDLDLUUUUURRRRRRRRURRRRRRRRRUUUUURUUUULDDDDLLLLLLUUUULUUUUUULUURRUURRRRDDRUUUUUULLLLLLLLLLLUDDDRRRRRRDDDDDDDDDDDDDDDDRRRRRRRDD",
};
const MOVE = { R: [1, 0], L: [-1, 0], U: [0, 1], D: [0, -1] };
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function setUpReplay(root) {
  const trail = root.querySelector(".trail");
  const head = root.querySelector(".head");
  const buttons = [...root.querySelectorAll("[data-run]")];
  let frame;

  function play(name) {
    cancelAnimationFrame(frame);
    let x = 30, y = 13;
    const points = [[x, y]];
    for (const step of RUNS[name]) {
      x += MOVE[step][0];
      y += MOVE[step][1];
      points.push([x, y]);
    }
    const px = points.map(([tx, ty]) => [1103.8 + (tx - 30) * 39.41, 831.2 - (ty - 13) * 39.41]);

    for (const b of buttons) {
      const on = b.dataset.run === name;
      b.setAttribute("aria-pressed", on);
      b.querySelector(".n").textContent = RUNS[b.dataset.run].length;
    }
    const counter = root.querySelector(`[data-run="${name}"] .n`);

    const draw = (at) => {
      const i = Math.floor(at);
      const shown = px.slice(0, i + 1);
      if (i < px.length - 1) {
        const t = at - i;
        shown.push([px[i][0] + (px[i + 1][0] - px[i][0]) * t, px[i][1] + (px[i + 1][1] - px[i][1]) * t]);
      }
      const last = shown[shown.length - 1];
      trail.setAttribute("points", shown.join(" "));
      head.setAttribute("cx", last[0]);
      head.setAttribute("cy", last[1]);
      counter.textContent = i;
    };

    const end = px.length - 1;
    if (reducedMotion.matches) return draw(end);
    let start;
    const tick = (now) => {
      start ??= now;
      const at = Math.min(end, (now - start) / 45);
      draw(at);
      if (at < end) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  for (const b of buttons) b.addEventListener("click", () => play(b.dataset.run));
  play("efficient");
}

// KD-tree demo: the same build and 10-nearest search as kd_tree.hpp, on 400 sample points.
function setUpKdTree(root) {
  const canvas = root.querySelector("canvas");
  const note = root.querySelector("figcaption span");
  const ctx = canvas.getContext("2d");
  const W = 800, H = 500, K = 10;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const points = Array.from({ length: 400 }, () => ({ x: 12 + random() * (W - 24), y: 12 + random() * (H - 24) }));

  function build(list, axis) {
    if (!list.length) return null;
    list.sort((a, b) => (axis ? a.y - b.y : a.x - b.x));
    const mid = list.length >> 1;
    const node = { p: list[mid], left: build(list.slice(0, mid), 1 - axis), right: build(list.slice(mid + 1), 1 - axis) };
    node.box = [node.p.x, node.p.x, node.p.y, node.p.y];
    for (const c of [node.left, node.right]) {
      if (!c) continue;
      node.box = [Math.min(node.box[0], c.box[0]), Math.max(node.box[1], c.box[1]), Math.min(node.box[2], c.box[2]), Math.max(node.box[3], c.box[3])];
    }
    return node;
  }
  const boxDistance = ([x0, x1, y0, y1], q) => Math.hypot(Math.max(x0 - q.x, 0, q.x - x1), Math.max(y0 - q.y, 0, q.y - y1));

  const tree = build(points.slice(), 0);
  let q = { x: 300, y: 230 };

  function draw() {
    const visited = new Set();
    const best = [];
    (function search(n) {
      if (!n || (best.length === K && boxDistance(n.box, q) > best[K - 1].d)) return;
      visited.add(n.p);
      best.push({ p: n.p, d: Math.hypot(n.p.x - q.x, n.p.y - q.y) });
      best.sort((a, b) => a.d - b.d);
      best.length = Math.min(best.length, K);
      let [a, b] = [n.left, n.right];
      if (a && b && boxDistance(a.box, q) > boxDistance(b.box, q)) [a, b] = [b, a];
      search(a);
      search(b);
    })(tree);

    const scale = Math.min(devicePixelRatio || 1, 2) * canvas.clientWidth / W;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const css = getComputedStyle(root);
    const colour = (name) => css.getPropertyValue(name).trim();
    const dot = (p, r) => { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); };

    ctx.fillStyle = colour("--faint");
    for (const p of points) if (!visited.has(p)) dot(p, 3.5);
    ctx.fillStyle = colour("--ink");
    for (const p of visited) dot(p, 4.5);
    ctx.strokeStyle = colour("--ink");
    ctx.lineWidth = 1.5;
    for (const { p } of best) { ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    ctx.fillStyle = colour("--gold");
    for (const { p } of best) { dot(p, 7); ctx.stroke(); }
    ctx.fillStyle = colour("--ink");
    ctx.fillRect(q.x - 6, q.y - 6, 12, 12);
    note.textContent = `Finding the 10 nearest points here meant checking ${visited.size} of 400.`;
  }

  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    q = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    draw();
  });
  canvas.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!move) return;
    e.preventDefault();
    q = { x: Math.min(W, Math.max(0, q.x + move[0])), y: Math.min(H, Math.max(0, q.y + move[1])) };
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
}

// Quorum demo: the write rule from KvController, without the network.
function setUpQuorum(root) {
  const followers = [...root.querySelectorAll("button.node")];
  const range = root.querySelector("input");
  const out = root.querySelector("output");

  function update() {
    const w = Number(range.value);
    const up = followers.filter((f) => f.getAttribute("aria-pressed") === "true").length;
    const acks = up + 1;
    root.querySelector(".w").textContent = w;
    for (const f of followers) f.querySelector("span").textContent = f.getAttribute("aria-pressed") === "true" ? "running" : "stopped";
    const ok = acks >= w;
    out.className = ok ? "" : "fail";
    out.innerHTML = ok
      ? `<b>201 Created</b><br>${acks} of 5 nodes can acknowledge and the write needs ${w}.`
      : `<b>503, status indeterminate</b><br>Only ${acks} of 5 nodes can acknowledge and the write needs ${w}. The leader has already stored the value, so the client can’t treat this as “nothing happened”.`;
  }
  for (const f of followers) {
    f.addEventListener("click", () => {
      f.setAttribute("aria-pressed", f.getAttribute("aria-pressed") !== "true");
      update();
    });
  }
  range.addEventListener("input", update);
  update();
}

// The Windows build is stored in 4 MB parts to stay under GitHub's file size limit.
function setUpDownload(root) {
  const base = "https://tianyuma2001.github.io/projectmg-portfolio/download-chunks-team-credits/";
  const button = root.querySelector("button");
  const status = root.querySelector(".status");

  button.addEventListener("click", async () => {
    button.disabled = true;
    status.textContent = "Downloading…";
    try {
      const get = async (name) => {
        const r = await fetch(base + name);
        if (!r.ok) throw new Error(`${name}: ${r.status}`);
        return r;
      };
      const manifest = await (await get("manifest.json")).json();
      const parts = [];
      for (const name of manifest.parts) {
        parts.push(await (await get(name)).arrayBuffer());
        status.textContent = `Downloading… ${Math.round((parts.length / manifest.parts.length) * 100)}%`;
      }
      const zip = new Blob(parts, { type: "application/zip" });
      const hash = await crypto.subtle.digest("SHA-256", await zip.arrayBuffer());
      const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (zip.size !== manifest.bytes || hex !== manifest.sha256) throw new Error("checksum mismatch");

      const link = document.createElement("a");
      link.href = URL.createObjectURL(zip);
      link.download = "ProjectMG-Windows.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      status.textContent = "Saved. Extract the ZIP, then open ProjectMG.exe.";
    } catch (error) {
      console.error(error);
      status.textContent = "The download didn’t finish. Check your connection and try again.";
    } finally {
      button.disabled = false;
    }
  });
}

document.querySelectorAll("[data-replay]").forEach(setUpReplay);
document.querySelectorAll(".kd").forEach(setUpKdTree);
document.querySelectorAll(".quorum").forEach(setUpQuorum);
document.querySelectorAll("[data-download]").forEach(setUpDownload);
