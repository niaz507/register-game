import {
  ROUND_COUNT,
  SHEET,
  buildGame,
  dailySeed,
  normalizeSeed,
  scoreRound,
  shareLine,
  rankFor,
  totalScore,
  clampPose,
} from "./register.js";

const BEST_KEY = "register-best";
const THEME_KEY = "register-theme";

const els = {
  play: document.getElementById("play"),
  proof: document.getElementById("proof"),
  sheet: document.getElementById("sheet"),
  roundIndex: document.getElementById("round-index"),
  roundName: document.getElementById("round-name"),
  roundDek: document.getElementById("round-dek"),
  stepNote: document.getElementById("step-note"),
  verdict: document.getElementById("verdict"),
  verdictScore: document.getElementById("verdict-score"),
  verdictNote: document.getElementById("verdict-note"),
  soFar: document.getElementById("so-far"),
  poseLabel: document.getElementById("pose-label"),
  turnLeft: document.getElementById("turn-left"),
  turnRight: document.getElementById("turn-right"),
  returnPlate: document.getElementById("return-plate"),
  registerSheet: document.getElementById("register-sheet"),
  nextSheet: document.getElementById("next-sheet"),
  seed: document.getElementById("seed"),
  theme: document.getElementById("theme-toggle"),
  rank: document.getElementById("rank"),
  total: document.getElementById("total-score"),
  share: document.getElementById("share-line"),
  copy: document.getElementById("copy-result"),
  bestLine: document.getElementById("best-line"),
  bestFoot: document.getElementById("best-foot"),
  proofList: document.getElementById("proof-list"),
  again: document.getElementById("again"),
  live: document.getElementById("live"),
  caption: document.getElementById("sheet-caption"),
};

const state = {
  seed: dailySeed(),
  game: null,
  roundIndex: 0,
  pose: { x: 0, y: 0, rot: 0 },
  locked: false,
  scores: [],
  notes: [],
  names: [],
  drag: null,
};

function readBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch (e) {
    return null;
  }
}

function writeBest(score) {
  const prev = readBest();
  if (prev == null || score > prev) {
    try {
      localStorage.setItem(BEST_KEY, String(score));
    } catch (e) {}
  }
}

function bestText() {
  const best = readBest();
  return best == null ? "Best · none yet" : `Best · ${best}`;
}

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "lamp" ? "lamp" : "night";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme === "lamp" ? "light" : "dark";
  const meta = document.getElementById("themeColor");
  if (meta) meta.setAttribute("content", theme === "lamp" ? "#F3EBDD" : "#2A1233");
  els.theme.setAttribute("aria-pressed", theme === "lamp" ? "true" : "false");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {}
}

function svgPoint(svg, clientX, clientY) {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  return pt.matrixTransform(ctm.inverse());
}

function plateTransform(pose) {
  return `translate(${SHEET.cx + pose.x} ${SHEET.cy + pose.y}) rotate(${pose.rot}) translate(${-SHEET.cx} ${-SHEET.cy})`;
}

function fibres() {
  const lines = [];
  for (let i = 0; i < 16; i++) {
    const y = 5 + i * 7.6;
    const wobble = (i % 3) - 1;
    lines.push(`<path class="fibre" d="M3 ${y} C 28 ${y + wobble * 0.6}, 64 ${y - wobble * 0.5}, 97 ${y + 0.3}"></path>`);
  }
  return lines.join("");
}

function gridMarkup(step) {
  const lines = [];
  for (let x = step; x < SHEET.width; x += step) {
    lines.push(`<line class="grid-line" x1="${x}" y1="4" x2="${x}" y2="${SHEET.height - 4}"></line>`);
  }
  for (let y = step; y < SHEET.height; y += step) {
    lines.push(`<line class="grid-line" x1="4" y1="${y}" x2="${SHEET.width - 4}" y2="${y}"></line>`);
  }
  return lines.join("");
}

function registrationMarks(kind) {
  const spots = [
    [11, 12],
    [89, 12],
    [11, 116],
    [89, 116],
  ];
  return spots
    .map(([x, y]) => {
      return `<g class="reg-mark ${kind}">
        <circle cx="${x}" cy="${y}" r="2.15"></circle>
        <path d="M${x - 3.3} ${y} H${x + 3.3} M${x} ${y - 3.3} V${y + 3.3}"></path>
      </g>`;
    })
    .join("");
}

function inkClass(kind, stroke) {
  if (kind === "ghost") return "ghost-ink";
  const base = kind === "key" ? "key-ink" : "second-ink";
  return stroke ? `${base} stroke-ink` : base;
}

function motifMarkup(id, kind) {
  const fill = inkClass(kind, false);
  const stroke = inkClass(kind, true);
  if (id === "target") {
    return `
      <circle class="${stroke}" cx="50" cy="64" r="20.5"></circle>
      <circle class="${stroke}" cx="50" cy="64" r="12.2"></circle>
      <circle class="${fill}" cx="50" cy="64" r="3.4"></circle>
      <path class="${stroke}" d="M50 40.5 V87.5 M26.5 64 H73.5"></path>
    `;
  }
  if (id === "glyph") {
    return `
      <path class="${fill}" fill-rule="evenodd" d="M34 42 H52.5 C62.8 42 68.5 47.4 68.5 55.2 C68.5 61.2 65.2 65.4 59.4 67.2 L70.2 86 H60.4 L50.8 68.6 H43.2 V86 H34 Z M43.2 49.2 V61.6 H51.6 C56.4 61.6 59.2 59.2 59.2 55.4 C59.2 51.6 56.4 49.2 51.6 49.2 Z"></path>
    `;
  }
  if (id === "sun") {
    const rays = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x1 = 50 + Math.cos(a) * 15.2;
      const y1 = 64 + Math.sin(a) * 15.2;
      const x2 = 50 + Math.cos(a) * 24.5;
      const y2 = 64 + Math.sin(a) * 24.5;
      rays.push(`<path class="${stroke}" d="M${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)}"></path>`);
    }
    return `<circle class="${fill}" cx="50" cy="64" r="11.4"></circle>${rays.join("")}`;
  }
  if (id === "leaf") {
    return `
      <path class="${fill}" d="M50 38 C63 46 70 58 68 72 C66 84 56 90 50 92 C44 90 34 84 32 72 C30 58 37 46 50 38 Z"></path>
      <path class="${kind === "ghost" ? "ghost-ink" : "vein"}" d="M50 44 V88 M50 58 L41 66 M50 66 L59 74"></path>
    `;
  }
  if (id === "arch") {
    return `
      <path class="${fill}" d="M32 90 V62 C32 48.5 40 40 50 40 C60 40 68 48.5 68 62 V90 Z"></path>
      <path class="${stroke}" d="M38 90 V63.5 C38 53 43.2 47 50 47 C56.8 47 62 53 62 63.5 V90"></path>
      <path class="${stroke}" d="M28 90 H72"></path>
    `;
  }
  if (id === "moth") {
    return `
      <ellipse class="${fill}" cx="38.5" cy="60" rx="12.5" ry="16" transform="rotate(-18 38.5 60)"></ellipse>
      <ellipse class="${fill}" cx="61.5" cy="60" rx="12.5" ry="16" transform="rotate(18 61.5 60)"></ellipse>
      <ellipse class="${fill}" cx="40" cy="76" rx="8.2" ry="10" transform="rotate(16 40 76)"></ellipse>
      <ellipse class="${fill}" cx="60" cy="76" rx="8.2" ry="10" transform="rotate(-16 60 76)"></ellipse>
      <path class="${stroke}" d="M50 48 V84 M50 50 L44 42 M50 50 L56 42"></path>
    `;
  }
  if (id === "tide") {
    return `
      <path class="${stroke}" d="M24 52 C32 44 40 44 48 52 C56 60 64 60 76 52"></path>
      <path class="${stroke}" d="M24 64 C32 56 40 56 48 64 C56 72 64 72 76 64"></path>
      <path class="${stroke}" d="M24 76 C32 68 40 68 48 76 C56 84 64 84 76 76"></path>
      <circle class="${fill}" cx="50" cy="64" r="3.1"></circle>
    `;
  }
  return `
    <circle class="${fill}" cx="42" cy="58" r="14.5"></circle>
    <rect class="${fill}" x="48" y="70" width="24" height="8.5"></rect>
    <rect class="${stroke}" x="30" y="78" width="18" height="14"></rect>
    <path class="${stroke}" d="M28 42 H72"></path>
  `;
}

function renderSheet(round) {
  const pose = state.pose;
  const ghost = state.locked
    ? `<g transform="${plateTransform(round.target)}">${registrationMarks("ghost")}${motifMarkup(round.id, "ghost")}</g>`
    : "";
  els.sheet.classList.toggle("is-held", Boolean(state.drag));
  els.sheet.classList.toggle("is-locked", state.locked);
  els.sheet.innerHTML = `
    <rect x="0" y="0" width="${SHEET.width}" height="${SHEET.height}" fill="var(--sheet)"></rect>
    ${fibres()}
    ${gridMarkup(round.grid)}
    ${registrationMarks("key")}
    <g>${motifMarkup(round.id, "key")}</g>
    <g transform="${plateTransform(pose)}">${registrationMarks("second")}${motifMarkup(round.id, "second")}</g>
    ${ghost}
  `;
}

function formatPose(pose) {
  const x = pose.x.toFixed(2);
  const y = pose.y.toFixed(2);
  const rot = pose.rot.toFixed(2);
  return `Shift ${x}, ${y} · ${rot}°`;
}

function renderChrome(round) {
  const n = state.roundIndex + 1;
  els.roundIndex.textContent = `${String(n).padStart(2, "0")} / 08`;
  els.roundName.textContent = round.name;
  els.roundDek.textContent = round.dek;
  const turn = round.rotate
    ? `The drum can slip. Turn in ${round.rotStep}° steps.`
    : "This pull is a shift only.";
  els.stepNote.textContent = `${turn} The grid is ${round.grid} units.`;
  els.soFar.textContent = String(totalScore(state.scores));
  els.poseLabel.textContent = state.locked ? `Locked · ${formatPose(state.pose)}` : "Plate free";
  els.turnLeft.hidden = !round.rotate;
  els.turnRight.hidden = !round.rotate;
  els.turnLeft.disabled = state.locked || !round.rotate;
  els.turnRight.disabled = state.locked || !round.rotate;
  els.returnPlate.disabled = state.locked;
  els.registerSheet.hidden = state.locked;
  els.nextSheet.hidden = !state.locked;
  els.nextSheet.textContent = state.roundIndex === ROUND_COUNT - 1 ? "See the proof" : "Next sheet";
  els.bestFoot.textContent = bestText();
  els.caption.textContent = state.locked
    ? "Hairline is the true seat · rose is where you locked"
    : "Key in saffron · second plate in rose";
}

function render() {
  if (!state.game) return;
  if (state.roundIndex >= ROUND_COUNT) return;
  const round = state.game.rounds[state.roundIndex];
  renderChrome(round);
  renderSheet(round);
}

function announce(text) {
  els.live.textContent = text;
}

function startGame(seedText) {
  state.seed = normalizeSeed(seedText);
  state.game = buildGame(state.seed);
  state.roundIndex = 0;
  state.scores = [];
  state.notes = [];
  state.names = [];
  els.seed.value = state.seed;
  els.play.hidden = false;
  els.proof.hidden = true;
  loadRound(0);
}

function loadRound(index) {
  const round = state.game.rounds[index];
  state.roundIndex = index;
  state.pose = { ...round.startPose };
  state.locked = false;
  state.drag = null;
  els.verdict.hidden = true;
  render();
  announce(`Round ${index + 1} of 8. ${round.name}.`);
}

function turn(dir, fine) {
  if (state.locked) return;
  const round = state.game.rounds[state.roundIndex];
  if (!round.rotate) return;
  const step = fine ? round.fineRot : round.rotStep;
  state.pose.rot += dir * step;
  render();
}

function nudge(dx, dy) {
  if (state.locked) return;
  state.pose = clampPose({
    x: state.pose.x + dx,
    y: state.pose.y + dy,
    rot: state.pose.rot,
  });
  render();
}

function returnPlate() {
  if (state.locked) return;
  const round = state.game.rounds[state.roundIndex];
  state.pose = { ...round.startPose };
  render();
}

function registerSheet() {
  if (state.locked) return;
  const round = state.game.rounds[state.roundIndex];
  const result = scoreRound(round, state.pose);
  state.locked = true;
  state.scores.push(result.points);
  state.notes.push(result.note);
  state.names.push(round.name);
  els.verdict.hidden = false;
  els.verdictScore.textContent = String(result.points);
  els.verdictNote.textContent = result.note;
  render();
  announce(`${result.points} points. ${result.note}`);
  if (window.matchMedia("(max-width: 860px)").matches) {
    els.nextSheet.scrollIntoView({ block: "nearest" });
  }
}

function showProof() {
  const total = totalScore(state.scores);
  writeBest(total);
  els.play.hidden = true;
  els.proof.hidden = false;
  els.rank.textContent = rankFor(total);
  els.total.textContent = String(total);
  els.share.value = shareLine(total);
  els.bestLine.textContent = bestText();
  els.bestFoot.textContent = bestText();
  els.proofList.innerHTML = state.scores
    .map((pts, i) => {
      const idx = String(i + 1).padStart(2, "0");
      return `<li>
        <span class="idx">${idx}</span>
        <span><span class="pname">${state.names[i]}</span><span class="pnote">${state.notes[i]}</span></span>
        <span class="pts">${pts}</span>
      </li>`;
    })
    .join("");
  announce(shareLine(total));
}

function nextSheet() {
  if (!state.locked) return;
  if (state.roundIndex >= ROUND_COUNT - 1) {
    showProof();
    return;
  }
  loadRound(state.roundIndex + 1);
}

function onPointerDown(event) {
  if (state.locked) return;
  event.preventDefault();
  const pt = svgPoint(els.sheet, event.clientX, event.clientY);
  state.drag = {
    x: pt.x,
    y: pt.y,
    poseX: state.pose.x,
    poseY: state.pose.y,
    pointer: event.pointerId,
  };
  els.sheet.setPointerCapture?.(event.pointerId);
  render();
}

function onPointerMove(event) {
  if (!state.drag || state.locked) return;
  const pt = svgPoint(els.sheet, event.clientX, event.clientY);
  state.pose = clampPose({
    x: state.drag.poseX + (pt.x - state.drag.x),
    y: state.drag.poseY + (pt.y - state.drag.y),
    rot: state.pose.rot,
  });
  render();
}

function onPointerUp() {
  if (!state.drag) return;
  state.drag = null;
  render();
}

function onKey(event) {
  const tag = event.target && event.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") {
    if (event.key === "Enter" && event.target === els.seed) {
      event.preventDefault();
      startGame(els.seed.value);
    }
    return;
  }
  if (!els.proof.hidden) return;
  const round = state.game && state.game.rounds[state.roundIndex];
  if (!round) return;
  const step = event.shiftKey ? round.fine : round.nudge;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    nudge(-step, 0);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    nudge(step, 0);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    nudge(0, -step);
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    nudge(0, step);
  } else if (event.key === "[") {
    event.preventDefault();
    turn(-1, event.shiftKey);
  } else if (event.key === "]") {
    event.preventDefault();
    turn(1, event.shiftKey);
  } else if (event.key === "Enter") {
    event.preventDefault();
    if (state.locked) nextSheet();
    else registerSheet();
  }
}

els.turnLeft.addEventListener("click", (event) => turn(-1, event.shiftKey));
els.turnRight.addEventListener("click", (event) => turn(1, event.shiftKey));
els.returnPlate.addEventListener("click", returnPlate);
els.registerSheet.addEventListener("click", registerSheet);
els.nextSheet.addEventListener("click", nextSheet);
els.again.addEventListener("click", () => startGame(els.seed.value));
els.theme.addEventListener("click", () => applyTheme(currentTheme() === "night" ? "lamp" : "night"));
els.copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.share.value);
    els.copy.textContent = "Copied";
    setTimeout(() => {
      els.copy.textContent = "Copy";
    }, 1200);
  } catch (e) {
    els.share.select();
  }
});
els.seed.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    startGame(els.seed.value);
  }
});

els.sheet.addEventListener("pointerdown", onPointerDown);
window.addEventListener("pointermove", onPointerMove);
window.addEventListener("pointerup", onPointerUp);
window.addEventListener("pointercancel", onPointerUp);
window.addEventListener("keydown", onKey);

applyTheme(currentTheme());

const params = new URLSearchParams(location.search);
startGame(params.get("seed") || "");
