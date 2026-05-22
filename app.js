// ===================================
// 30 Day Plank Challenge – app.js
// ===================================

// --- Challenge data ---
// Times in seconds for each of the 30 days
const CHALLENGE_DAYS = [
  20, 20, 30, 30, 40,   // Week 1
  45, 45, 60, 60, 75,   // Week 2
  90, 90, 105, 120, 120, // Week 3 start
  135, 150, 150, 165, 180, // Week 3 end
  180, 195, 210, 210, 225, // Week 4 start
  240, 240, 255, 270, 300, // Week 4 end → 5 min!
];

// --- State ---
/** @type {Set<number>} Indices (0-based) of completed days */
const completedDays = new Set(loadCompleted());

let currentDay = null;  // 0-based index of open day
let totalSeconds = 0;   // Target seconds for current day
let elapsed = 0;        // Elapsed seconds
let running = false;
let intervalId = null;
let completedInSession = false; // Whether user finished timer this session

// --- DOM refs ---
const daysGrid       = document.getElementById('daysGrid');
const progressFill   = document.getElementById('progressFill');
const progressLabel  = document.getElementById('progressLabel');

const modalBackdrop  = document.getElementById('modalBackdrop');
const modalClose     = document.getElementById('modalClose');
const modalDayBadge  = document.getElementById('modalDayBadge');
const modalTarget    = document.getElementById('modalTarget');
const timerMin       = document.getElementById('timerMin');
const timerSec       = document.getElementById('timerSec');
const timerRingFill  = document.getElementById('timerRingFill');
const btnStart       = document.getElementById('btnStart');
const btnPause       = document.getElementById('btnPause');
const btnReset       = document.getElementById('btnReset');
const btnComplete    = document.getElementById('btnComplete');
const confettiCanvas = document.getElementById('confettiCanvas');

// Ring circumference (2 * π * r) where r = 54
const RING_CIRCUMFERENCE = 2 * Math.PI * 54; // ≈ 339.3

// ===================================
// Helpers
// ===================================

/**
 * Format seconds into "MM:SS" string
 * @param {number} s
 * @returns {string}
 */
function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * Format seconds into human readable label e.g. "1:30 min" or "30 s"
 * @param {number} s
 * @returns {string}
 */
function formatLabel(s) {
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `${m} min` : `${m}:${String(rem).padStart(2, '0')} min`;
}

/** Load completed day indices from localStorage */
function loadCompleted() {
  try {
    const raw = localStorage.getItem('plank_completed');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Save completed days to localStorage */
function saveCompleted() {
  localStorage.setItem('plank_completed', JSON.stringify([...completedDays]));
}

// ===================================
// Build the grid
// ===================================

function buildGrid() {
  daysGrid.innerHTML = '';

  CHALLENGE_DAYS.forEach((seconds, i) => {
    const dayNum = i + 1;
    const isDone = completedDays.has(i);

    // Determine status class
    let stateClass = 'day-card--locked';
    let statusText = '🔒 Čeká';

    if (isDone) {
      stateClass = 'day-card--done';
      statusText = '✅ Splněno';
    } else if (i === 0 || completedDays.has(i - 1)) {
      // Unlocked: either day 1 or previous day is done
      stateClass = 'day-card--active';
      statusText = '▶ Zahájit';
    }

    const card = document.createElement('div');
    card.className = `day-card ${stateClass}`;
    card.dataset.day = i;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', stateClass === 'day-card--locked' ? '-1' : '0');
    card.setAttribute('aria-label', `Den ${dayNum}: ${formatTime(seconds)}`);

    card.innerHTML = `
      ${isDone ? '<span class="day-card__check">✓</span>' : ''}
      <div class="day-card__num">Den ${dayNum}</div>
      <div class="day-card__time">${formatTime(seconds)}</div>
      <div class="day-card__status">${statusText}</div>
    `;

    // Click – only open if not locked
    if (stateClass !== 'day-card--locked') {
      card.addEventListener('click', () => openModal(i));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') openModal(i);
      });
    }

    daysGrid.appendChild(card);
  });

  updateProgress();
}

// ===================================
// Progress bar
// ===================================

function updateProgress() {
  const count = completedDays.size;
  const pct = (count / 30) * 100;
  progressFill.style.width = `${pct}%`;
  progressLabel.textContent = `${count} / 30 dní`;
}

// ===================================
// Timer logic
// ===================================

/** Set timer display + ring to match current elapsed */
function renderTimer() {
  const remaining = Math.max(totalSeconds - elapsed, 0);
  const [minPart, secPart] = formatTime(remaining).split(':');
  timerMin.textContent = minPart;
  timerSec.textContent = secPart;

  // Ring: goes from full → 0
  const progress = elapsed / totalSeconds;
  const offset = RING_CIRCUMFERENCE * (1 - progress);
  timerRingFill.style.strokeDashoffset = offset;

  // Color shift: purple → green as it fills
  if (progress >= 1) {
    timerRingFill.style.stroke = 'var(--green)';
    timerRingFill.style.filter = 'drop-shadow(0 0 8px var(--green))';
  } else {
    timerRingFill.style.stroke = '';
    timerRingFill.style.filter = '';
  }
}

function startTimer() {
  if (running) return;
  running = true;
  btnStart.disabled = true;
  btnPause.disabled = false;

  intervalId = setInterval(() => {
    elapsed++;
    renderTimer();

    if (elapsed >= totalSeconds) {
      clearInterval(intervalId);
      running = false;
      onTimerComplete();
    }
  }, 1000);
}

function pauseTimer() {
  if (!running) return;
  running = false;
  clearInterval(intervalId);
  btnStart.disabled = false;
  btnPause.disabled = true;
  btnStart.textContent = '▶ Pokračovat';
}

function resetTimer() {
  running = false;
  clearInterval(intervalId);
  elapsed = 0;
  renderTimer();
  btnStart.disabled = false;
  btnPause.disabled = true;
  btnStart.textContent = '▶ Start';
  completedInSession = false;

  // Disable complete button only if day not already done
  if (!completedDays.has(currentDay)) {
    btnComplete.disabled = true;
  }
}

function onTimerComplete() {
  completedInSession = true;
  btnStart.disabled = true;
  btnPause.disabled = true;
  btnStart.textContent = '▶ Start';

  // Unlock complete button
  btnComplete.disabled = false;
  btnComplete.classList.remove('btn--complete--done');
  btnComplete.textContent = '✅ Označit jako splněno';

  // Small haptic pulse animation on timer
  confettiCanvas.style.pointerEvents = 'none';
  launchConfetti();
}

// ===================================
// Modal
// ===================================

function openModal(dayIndex) {
  currentDay = dayIndex;
  totalSeconds = CHALLENGE_DAYS[dayIndex];
  elapsed = 0;
  completedInSession = false;
  running = false;
  clearInterval(intervalId);

  // Update content
  modalDayBadge.textContent = `Den ${dayIndex + 1}`;
  document.getElementById('modalTitle').textContent = 'Plank Challenge';
  modalTarget.textContent = `Cíl: ${formatTime(totalSeconds)} (${formatLabel(totalSeconds)})`;

  // Add gradient defs into SVG (once)
  ensureGradient();

  // Reset ring & display
  renderTimer();

  // Button states
  btnStart.disabled = false;
  btnStart.textContent = '▶ Start';
  btnPause.disabled = true;

  const alreadyDone = completedDays.has(dayIndex);
  btnComplete.disabled = !alreadyDone && !completedInSession;

  if (alreadyDone) {
    btnComplete.textContent = '✅ Již splněno';
    btnComplete.classList.add('btn--complete--done');
  } else {
    btnComplete.textContent = '✅ Označit jako splněno';
    btnComplete.classList.remove('btn--complete--done');
  }

  // Show modal
  modalBackdrop.classList.add('modal-backdrop--visible');
  modalBackdrop.setAttribute('aria-hidden', 'false');
  btnStart.focus();
}

function closeModal() {
  // Stop timer if running
  if (running) pauseTimer();

  modalBackdrop.classList.remove('modal-backdrop--visible');
  modalBackdrop.setAttribute('aria-hidden', 'true');
  currentDay = null;
}

/** Inject SVG gradient definition once */
function ensureGradient() {
  const svgEl = document.getElementById('timerRingSvg');
  if (svgEl.querySelector('defs')) return;

  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = `
    <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#6c63ff" />
      <stop offset="100%" stop-color="#a89dff" />
    </linearGradient>
  `;
  svgEl.prepend(defs);
  timerRingFill.setAttribute('stroke', 'url(#timerGradient)');
}

// ===================================
// Mark as complete
// ===================================

function markComplete() {
  if (currentDay === null) return;
  if (completedDays.has(currentDay)) return;

  completedDays.add(currentDay);
  saveCompleted();
  buildGrid(); // Re-render to unlock next day

  // Update modal button
  btnComplete.textContent = '✅ Již splněno';
  btnComplete.classList.add('btn--complete--done');

  // Short delay then close
  setTimeout(closeModal, 1200);
}

// ===================================
// Confetti
// ===================================

/** @type {{ x: number, y: number, vx: number, vy: number, color: string, size: number, rotation: number, rotationSpeed: number }[]} */
let confettiParticles = [];

const CONFETTI_COLORS = [
  '#6c63ff', '#a89dff', '#22c55e', '#f97316',
  '#facc15', '#38bdf8', '#f472b6', '#fff',
];

function launchConfetti() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  confettiCanvas.width = W;
  confettiCanvas.height = H;

  confettiParticles = Array.from({ length: 100 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * 200,
    y: H * 0.3,
    vx: (Math.random() - 0.5) * 8,
    vy: -(Math.random() * 6 + 4),
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    size: Math.random() * 6 + 4,
    rotation: Math.random() * 360,
    rotationSpeed: (Math.random() - 0.5) * 8,
  }));

  requestAnimationFrame(animateConfetti);
}

function animateConfetti() {
  const ctx = confettiCanvas.getContext('2d');
  ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

  confettiParticles.forEach((p, i) => {
    p.x  += p.vx;
    p.y  += p.vy;
    p.vy += 0.25; // gravity
    p.vx *= 0.99; // air resistance
    p.rotation += p.rotationSpeed;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((p.rotation * Math.PI) / 180);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, 1 - p.y / (confettiCanvas.height * 1.1));
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.5);
    ctx.restore();

    // Remove off-screen particles
    if (p.y > confettiCanvas.height) {
      confettiParticles.splice(i, 1);
    }
  });

  if (confettiParticles.length > 0) {
    requestAnimationFrame(animateConfetti);
  } else {
    // Clear canvas
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }
}

// ===================================
// Event listeners
// ===================================

btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);
btnComplete.addEventListener('click', markComplete);
modalClose.addEventListener('click', closeModal);

// Close on backdrop click
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});

// Close on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalBackdrop.classList.contains('modal-backdrop--visible')) {
    closeModal();
  }
});

// ===================================
// Init
// ===================================

buildGrid();
