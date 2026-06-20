// European roulette wheel order (0-36)
const WHEEL_ORDER = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const CHIP_VALUES = [1, 5, 10, 25, 100];
const STORAGE_KEY = "roulette_balance";

let balance = Number(localStorage.getItem(STORAGE_KEY)) || 1000;
let selectedChip = CHIP_VALUES[0];
let bets = {}; // key: bet id, value: { amount, payout, numbers: [] }
let spinning = false;

function colorOf(n) {
  if (n === 0) return "green";
  return RED_NUMBERS.has(n) ? "red" : "black";
}

function fmt(n) { return n.toLocaleString("he-IL"); }

function updateBalanceDisplay() {
  document.getElementById("balance").textContent = fmt(balance);
  localStorage.setItem(STORAGE_KEY, balance);
}

// ---------- Build wheel ----------
function buildWheel() {
  const wheel = document.getElementById("wheel");
  const step = 360 / WHEEL_ORDER.length;
  const radius = 100;
  WHEEL_ORDER.forEach((num, i) => {
    const angle = i * step;
    const el = document.createElement("div");
    el.className = "wheel-number";
    el.style.background = colorOf(num) === "red" ? "#c0392b" : colorOf(num) === "black" ? "#1c1c1c" : "#0a8a4f";
    el.style.transform = `rotate(${angle}deg) translateY(-${radius}px) rotate(${-angle}deg)`;
    el.textContent = num;
    wheel.appendChild(el);
  });
}

// ---------- Build betting board ----------
function buildBoard() {
  const grid = document.getElementById("numbersGrid");

  const zero = document.createElement("div");
  zero.className = "cell green";
  zero.dataset.bet = "straight-0";
  zero.textContent = "0";
  grid.appendChild(zero);

  // 3 rows x 12 cols, numbers go 3,6,9... on top row down to 1,4,7... pattern standard table
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 12; col++) {
      const num = col * 3 + (3 - row);
      const cell = document.createElement("div");
      cell.className = `cell ${colorOf(num)}`;
      cell.dataset.bet = `straight-${num}`;
      cell.textContent = num;
      grid.appendChild(cell);
    }
  }

  const outside = document.getElementById("outsideBets");
  const outsideDefs = [
    { id: "dozen-1", label: "1-12" },
    { id: "dozen-2", label: "13-24" },
    { id: "dozen-3", label: "25-36" },
    { id: "low", label: "1-18" },
    { id: "even", label: "זוגי" },
    { id: "red", label: "אדום", cls: "red" },
    { id: "black", label: "שחור", cls: "black" },
    { id: "odd", label: "אי-זוגי" },
    { id: "high", label: "19-36" },
    { id: "col-1", label: "עמודה 1" },
    { id: "col-2", label: "עמודה 2" },
    { id: "col-3", label: "עמודה 3" },
  ];
  outsideDefs.forEach(def => {
    const cell = document.createElement("div");
    cell.className = `outside-cell ${def.cls || ""}`;
    cell.dataset.bet = def.id;
    cell.textContent = def.label;
    outside.appendChild(cell);
  });
}

function numbersForBet(betId) {
  if (betId.startsWith("straight-")) return [Number(betId.split("-")[1])];
  if (betId.startsWith("dozen-")) {
    const d = Number(betId.split("-")[1]);
    return Array.from({ length: 12 }, (_, i) => (d - 1) * 12 + i + 1);
  }
  if (betId.startsWith("col-")) {
    const c = Number(betId.split("-")[1]);
    return Array.from({ length: 12 }, (_, i) => c + i * 3);
  }
  if (betId === "low") return Array.from({ length: 18 }, (_, i) => i + 1);
  if (betId === "high") return Array.from({ length: 18 }, (_, i) => i + 19);
  if (betId === "even") return Array.from({ length: 36 }, (_, i) => i + 1).filter(n => n % 2 === 0);
  if (betId === "odd") return Array.from({ length: 36 }, (_, i) => i + 1).filter(n => n % 2 === 1);
  if (betId === "red") return [...RED_NUMBERS];
  if (betId === "black") return Array.from({ length: 36 }, (_, i) => i + 1).filter(n => !RED_NUMBERS.has(n));
  return [];
}

function payoutMultiplier(betId) {
  if (betId.startsWith("straight-")) return 35;
  if (betId.startsWith("dozen-") || betId.startsWith("col-")) return 2;
  return 1; // red/black/even/odd/low/high pay 1:1
}

// ---------- Betting interactions ----------
function placeBet(betId, el) {
  if (spinning) return;
  if (selectedChip > balance) return;
  balance -= selectedChip;
  updateBalanceDisplay();

  if (!bets[betId]) bets[betId] = { amount: 0, numbers: numbersForBet(betId), payout: payoutMultiplier(betId) };
  bets[betId].amount += selectedChip;

  let stack = el.querySelector(".chip-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "chip-stack";
    el.appendChild(stack);
  }
  stack.textContent = bets[betId].amount;

  updateTotalBet();
}

function updateTotalBet() {
  const total = Object.values(bets).reduce((sum, b) => sum + b.amount, 0);
  document.getElementById("totalBet").textContent = `סך הימור: ${fmt(total)}`;
}

function clearBets() {
  if (spinning) return;
  const refund = Object.values(bets).reduce((sum, b) => sum + b.amount, 0);
  balance += refund;
  bets = {};
  document.querySelectorAll(".chip-stack").forEach(el => el.remove());
  updateBalanceDisplay();
  updateTotalBet();
}

function buildChips() {
  const wrap = document.getElementById("chips");
  CHIP_VALUES.forEach((val, i) => {
    const chip = document.createElement("div");
    chip.className = "chip" + (i === 0 ? " selected" : "");
    chip.style.background = ["#3b82f6", "#22c55e", "#eab308", "#ef4444", "#a855f7"][i % 5];
    chip.textContent = val;
    chip.addEventListener("click", () => {
      selectedChip = val;
      document.querySelectorAll(".chip").forEach(c => c.classList.remove("selected"));
      chip.classList.add("selected");
    });
    wrap.appendChild(chip);
  });
}

// ---------- Spin logic ----------
let currentRotation = 0;

function spin() {
  if (spinning) return;
  if (Object.keys(bets).length === 0) return;
  spinning = true;
  document.getElementById("spinBtn").disabled = true;

  const winningNumber = WHEEL_ORDER[Math.floor(Math.random() * WHEEL_ORDER.length)];
  const indexInWheel = WHEEL_ORDER.indexOf(winningNumber);
  const step = 360 / WHEEL_ORDER.length;
  const targetAngle = 360 - indexInWheel * step;
  const fullSpins = 5 * 360;
  currentRotation += fullSpins + ((targetAngle - (currentRotation % 360)) % 360 + 360) % 360;

  const wheel = document.getElementById("wheel");
  wheel.style.transform = `rotate(${currentRotation}deg)`;

  setTimeout(() => {
    resolveSpin(winningNumber);
    spinning = false;
    document.getElementById("spinBtn").disabled = false;
  }, 3050);
}

function resolveSpin(winningNumber) {
  document.getElementById("resultNumber").textContent = winningNumber;
  document.getElementById("resultNumber").style.background = colorOf(winningNumber) === "red" ? "#c0392b" : colorOf(winningNumber) === "black" ? "#1c1c1c" : "#0a8a4f";

  let winnings = 0;
  Object.values(bets).forEach(bet => {
    if (bet.numbers.includes(winningNumber)) {
      winnings += bet.amount * (bet.payout + 1);
    }
  });
  balance += winnings;
  updateBalanceDisplay();

  addHistory(winningNumber);

  bets = {};
  document.querySelectorAll(".chip-stack").forEach(el => el.remove());
  updateTotalBet();

  if (balance <= 0) {
    setTimeout(() => {
      alert("נגמרה היתרה! מקבלים עוד 1000 כדי להמשיך לשחק.");
      balance = 1000;
      updateBalanceDisplay();
    }, 200);
  }
}

function addHistory(num) {
  const list = document.getElementById("history");
  const chip = document.createElement("div");
  chip.className = "history-chip";
  chip.style.background = colorOf(num) === "red" ? "#c0392b" : colorOf(num) === "black" ? "#1c1c1c" : "#0a8a4f";
  chip.textContent = num;
  list.insertBefore(chip, list.firstChild);
  while (list.children.length > 15) list.removeChild(list.lastChild);
}

// ---------- Init ----------
function init() {
  updateBalanceDisplay();
  buildWheel();
  buildBoard();
  buildChips();

  document.getElementById("numbersGrid").addEventListener("click", e => {
    const cell = e.target.closest(".cell");
    if (cell) placeBet(cell.dataset.bet, cell);
  });
  document.getElementById("outsideBets").addEventListener("click", e => {
    const cell = e.target.closest(".outside-cell");
    if (cell) placeBet(cell.dataset.bet, cell);
  });
  document.getElementById("spinBtn").addEventListener("click", spin);
  document.getElementById("clearBtn").addEventListener("click", clearBets);
}

init();
