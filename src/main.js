import { levels } from "./game/levels.js";
import { Renderer } from "./game/renderer.js";
import { OneLineGame } from "./game/state.js";

const canvas = document.querySelector("#gameCanvas");
const levelButton = document.querySelector("#levelButton");
const closePicker = document.querySelector("#closePicker");
const levelPicker = document.querySelector("#levelPicker");
const levelGrid = document.querySelector("#levelGrid");
const levelName = document.querySelector("#levelName");
const levelGoal = document.querySelector("#levelGoal");
const inkLabel = document.querySelector("#inkLabel");
const inkFill = document.querySelector("#inkFill");
const stars = document.querySelector("#stars");
const hintButton = document.querySelector("#hintButton");
const restartButton = document.querySelector("#restartButton");
const nextButton = document.querySelector("#nextButton");
const toast = document.querySelector("#toast");
const resultPanel = document.querySelector("#resultPanel");
const resultTitle = document.querySelector("#resultTitle");
const resultText = document.querySelector("#resultText");
const resultRestart = document.querySelector("#resultRestart");
const resultNext = document.querySelector("#resultNext");

const game = new OneLineGame();
const renderer = new Renderer(canvas, game);

let snapshot = game.snapshot();
let isPointerDown = false;
let lastFrame = performance.now();

game.onChange((nextSnapshot) => {
  snapshot = nextSnapshot;
  syncUi(nextSnapshot);
});

function syncUi(state) {
  levelName.textContent = state.level.name;
  levelGoal.textContent = state.level.goal;
  inkLabel.textContent = `${state.inkLeft}%`;
  inkFill.style.width = `${state.inkLeft}%`;
  stars.textContent = state.stars ? "★".repeat(state.stars) + "☆".repeat(3 - state.stars) : "☆☆☆";
  toast.textContent = state.message;
  nextButton.disabled = state.status !== "success";

  resultPanel.classList.toggle("hidden", state.status !== "success" && state.status !== "failed");
  if (state.status === "success") {
    resultTitle.textContent = `${"★".repeat(state.stars)} 相遇成功`;
    resultText.textContent = `剩余墨水 ${state.inkLeft}%，继续挑战更短的一笔`;
  } else if (state.status === "failed") {
    resultTitle.textContent = "再试一笔";
    resultText.textContent = state.message;
  }

  [...levelGrid.children].forEach((button, index) => {
    button.classList.toggle("active", index === state.levelIndex);
    const best = state.bestStars[index];
    button.textContent = best ? `${index + 1} ${"★".repeat(best)}` : `${index + 1}`;
  });
}

function buildLevelGrid() {
  levelGrid.innerHTML = "";
  levels.forEach((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => {
      game.loadLevel(index);
      levelPicker.classList.add("hidden");
    });
    levelGrid.append(button);
  });
}

function pointerPoint(event) {
  const p = renderer.toWorld(event);
  return {
    x: Math.max(0, Math.min(snapshot.level.bounds.w, p.x)),
    y: Math.max(0, Math.min(snapshot.level.bounds.h, p.y))
  };
}

canvas.addEventListener("pointerdown", (event) => {
  const started = game.startDraw(pointerPoint(event));
  isPointerDown = started;
  if (started) canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!isPointerDown) return;
  game.addDrawPoint(pointerPoint(event));
});

canvas.addEventListener("pointerup", () => {
  isPointerDown = false;
  game.finishDraw();
});

canvas.addEventListener("pointercancel", () => {
  isPointerDown = false;
  game.finishDraw();
});

levelButton.addEventListener("click", () => levelPicker.classList.toggle("hidden"));
closePicker.addEventListener("click", () => levelPicker.classList.add("hidden"));
hintButton.addEventListener("click", () => game.toggleHint());
restartButton.addEventListener("click", () => game.restart());
nextButton.addEventListener("click", () => game.next());
resultRestart.addEventListener("click", () => game.restart());
resultNext.addEventListener("click", () => game.next());

window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "r") game.restart();
  if (event.key.toLowerCase() === "h") game.toggleHint();
  if (event.key === "ArrowRight" && snapshot.status === "success") game.next();
});

function loop(now) {
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;
  game.update(dt);
  renderer.draw(snapshot);
  requestAnimationFrame(loop);
}

buildLevelGrid();
syncUi(snapshot);
requestAnimationFrame(loop);

