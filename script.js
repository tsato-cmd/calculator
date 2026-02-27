'use strict';

// ── History ─────────────────────────────────────────────────────────────
const MAX_HISTORY = 30;
const history = [];

function pushHistory(expr, result) {
  if (result === 'Error') return;
  history.unshift({ expr, result });
  if (history.length > MAX_HISTORY) history.pop();
}

function renderHistory() {
  const list = document.getElementById('historyList');
  if (history.length === 0) {
    list.innerHTML = '<div class="history-empty">計算履歴はありません</div>';
    return;
  }
  list.innerHTML = history.map((item, i) =>
    `<div class="history-item" data-index="${i}">
      <div class="h-expr">${item.expr}</div>
      <div class="h-result">${item.result}</div>
    </div>`
  ).join('');

  list.querySelectorAll('.history-item').forEach(el => {
    el.addEventListener('click', () => {
      const item = history[parseInt(el.dataset.index, 10)];
      state.current    = item.result;
      state.previous   = '';
      state.operator   = null;
      state.resetOnNext = false;
      state.justEqualed = true;
      document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active'));
      updateDisplay(state.current, item.expr);
      closeHistory();
    });
  });
}

function toggleHistory() {
  const panel = document.getElementById('historyPanel');
  const isOpen = panel.classList.toggle('open');
  if (isOpen) renderHistory();
}

function closeHistory() {
  document.getElementById('historyPanel').classList.remove('open');
}

// ── State ──────────────────────────────────────────────────────────────
const state = {
  current: '0',
  previous: '',
  operator: null,
  resetOnNext: false,
  justEqualed: false,
};

// ── DOM refs ────────────────────────────────────────────────────────────
const resultEl = document.getElementById('result');
const exprEl   = document.getElementById('expression');

// ── Display ─────────────────────────────────────────────────────────────
function updateDisplay(value, expression = '') {
  const str = formatNumber(value);
  resultEl.textContent = str;
  exprEl.textContent   = expression;

  // Responsive font size
  resultEl.classList.remove('small', 'xs');
  if (str.length > 12) resultEl.classList.add('xs');
  else if (str.length > 8) resultEl.classList.add('small');
}

function formatNumber(val) {
  const num = parseFloat(val);
  if (isNaN(num)) return val;

  // Handle very large/small numbers with exponential notation
  if (Math.abs(num) >= 1e10 || (Math.abs(num) < 1e-6 && num !== 0)) {
    return num.toExponential(4).replace(/\.?0+e/, 'e');
  }

  // Limit decimal places
  const parts = val.toString().split('.');
  if (parts[1] && parts[1].length > 8) {
    return parseFloat(num.toFixed(8)).toString();
  }

  return val.toString();
}

function flashResult() {
  resultEl.classList.add('flash');
  setTimeout(() => resultEl.classList.remove('flash'), 300);
}

// ── Core logic ──────────────────────────────────────────────────────────
function inputDigit(digit) {
  if (state.resetOnNext) {
    state.current    = digit === '.' ? '0.' : digit;
    state.resetOnNext = false;
  } else {
    if (digit === '.') {
      if (state.current.includes('.')) return;
      state.current += '.';
    } else {
      state.current = state.current === '0' ? digit : state.current + digit;
    }
  }
  state.justEqualed = false;
  updateDisplay(state.current, buildExpression());
}

function setOperator(op) {
  if (state.operator && !state.resetOnNext) {
    calculate();
  }

  state.previous = state.current;
  state.operator = op;
  state.resetOnNext = true;

  // Highlight active operator button
  document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.btn-op').forEach(b => {
    if (b.dataset.value === op) b.classList.add('active');
  });

  updateDisplay(state.current, buildExpression());
}

function calculate() {
  if (!state.operator || state.resetOnNext) return;

  const a = parseFloat(state.previous);
  const b = parseFloat(state.current);
  let result;

  switch (state.operator) {
    case '+': result = a + b; break;
    case '-': result = a - b; break;
    case '×': result = a * b; break;
    case '÷': result = b === 0 ? 'Error' : a / b; break;
    default: return;
  }

  const expr = `${formatNumber(state.previous)} ${state.operator} ${formatNumber(state.current)} =`;
  state.current   = result === 'Error' ? 'Error' : String(parseFloat(result.toFixed(10)));
  state.previous  = '';
  state.operator  = null;
  state.resetOnNext = true;
  state.justEqualed = true;

  document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active'));
  flashResult();
  updateDisplay(state.current, expr);
  pushHistory(expr, state.current);
}

function buildExpression() {
  if (!state.operator) return '';
  return `${formatNumber(state.previous)} ${state.operator}`;
}

function clear() {
  state.current     = '0';
  state.previous    = '';
  state.operator    = null;
  state.resetOnNext = false;
  state.justEqualed = false;
  document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active'));
  updateDisplay('0', '');
}

function toggleSign() {
  if (state.current === '0' || state.current === 'Error') return;
  state.current = String(parseFloat(state.current) * -1);
  updateDisplay(state.current, buildExpression());
}

function percent() {
  if (state.current === 'Error') return;
  const val = parseFloat(state.current);
  if (state.operator && state.previous) {
    // Percentage of previous value
    state.current = String((parseFloat(state.previous) * val) / 100);
  } else {
    state.current = String(val / 100);
  }
  updateDisplay(state.current, buildExpression());
}

// ── Event handlers ───────────────────────────────────────────────────────
document.querySelectorAll('.btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    createRipple(e, btn);

    const val    = btn.dataset.value;
    const action = btn.dataset.action;

    if (val !== undefined) {
      if (['+', '-', '×', '÷'].includes(val)) {
        setOperator(val);
      } else {
        inputDigit(val);
      }
    } else if (action) {
      switch (action) {
        case 'clear':   clear();       break;
        case 'sign':    toggleSign();  break;
        case 'percent': percent();     break;
        case 'equals':  calculate();   break;
      }
    }
  });
});

// ── Keyboard support ─────────────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const key = e.key;
  let matched = true;

  if (key >= '0' && key <= '9') inputDigit(key);
  else if (key === '.')  inputDigit('.');
  else if (key === '+')  setOperator('+');
  else if (key === '-')  setOperator('-');
  else if (key === '*')  setOperator('×');
  else if (key === '/')  { e.preventDefault(); setOperator('÷'); }
  else if (key === 'Enter' || key === '=') calculate();
  else if (key === 'Escape') clear();
  else if (key === 'Backspace') backspace();
  else if (key === '%') percent();
  else matched = false;

  if (matched) {
    // Visual feedback on keyboard press
    highlightKey(key);
  }
});

function backspace() {
  if (state.resetOnNext || state.justEqualed) return;
  if (state.current.length <= 1 || state.current === 'Error') {
    state.current = '0';
  } else {
    state.current = state.current.slice(0, -1);
  }
  updateDisplay(state.current, buildExpression());
}

function highlightKey(key) {
  const map = {
    '0':'0','1':'1','2':'2','3':'3','4':'4',
    '5':'5','6':'6','7':'7','8':'8','9':'9',
    '.':'.', '+':'+', '-':'-', '*':'×', '/':'÷',
    'Enter':'=', '=':'=',
  };
  const val = map[key];
  if (!val) return;

  document.querySelectorAll('.btn').forEach(btn => {
    const bVal = btn.dataset.value || (btn.dataset.action === 'equals' ? '=' : '');
    if (bVal === val) {
      btn.style.filter = 'brightness(1.4)';
      setTimeout(() => btn.style.filter = '', 120);
    }
  });
}

// ── Ripple ───────────────────────────────────────────────────────────────
function createRipple(e, btn) {
  const ripple = document.createElement('span');
  ripple.classList.add('ripple');
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  ripple.style.width  = ripple.style.height = size + 'px';
  ripple.style.left   = (e.clientX - rect.left  - size / 2) + 'px';
  ripple.style.top    = (e.clientY - rect.top   - size / 2) + 'px';
  btn.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove());
}

// ── Floating particles ───────────────────────────────────────────────────
function initParticles() {
  const container = document.createElement('div');
  container.classList.add('particles');
  document.body.appendChild(container);

  for (let i = 0; i < 18; i++) {
    const p = document.createElement('div');
    p.classList.add('particle');
    const hue   = Math.random() > 0.5 ? '260' : '190';
    const size  = Math.random() * 3 + 1;
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      width: ${size}px;
      height: ${size}px;
      background: hsla(${hue}, 80%, 65%, ${Math.random() * 0.5 + 0.2});
      animation-duration: ${Math.random() * 12 + 8}s;
      animation-delay: ${Math.random() * -15}s;
      border-radius: 50%;
      box-shadow: 0 0 ${size * 3}px hsla(${hue}, 80%, 65%, 0.4);
    `;
    container.appendChild(p);
  }
}

// ── Keyboard hint ─────────────────────────────────────────────────────────
function addKeyboardHint() {
  const hint = document.createElement('div');
  hint.classList.add('kbd-hint');
  hint.textContent = 'keyboard supported · ESC to clear · ⌫ backspace';
  document.querySelector('.calculator').appendChild(hint);
}

// ── Init ─────────────────────────────────────────────────────────────────
updateDisplay('0');
initParticles();
addKeyboardHint();

document.getElementById('historyToggle').addEventListener('click', toggleHistory);
document.getElementById('historyClose').addEventListener('click', closeHistory);
document.getElementById('historyClear').addEventListener('click', () => {
  history.length = 0;
  renderHistory();
});
