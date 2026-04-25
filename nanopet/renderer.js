const aora   = document.querySelector('.aora');
const pet    = document.querySelector('.pet');
const pupils = document.querySelectorAll('.pupil');
const eyes   = document.querySelectorAll('.eye');
const mouth  = document.querySelector('.mouth');
const weatherUI = document.querySelector('.weather');

// ── State management ────────────────────────────────────────────────
let vibinTimer = null;

const setState = state => {
  aora.className = `aora ${state}`;
  if (state !== 'vibin') {
    clearTimeout(vibinTimer);
    vibinTimer = null;
    aora.classList.remove('vibin-hard');
  } else if (!vibinTimer) {
    vibinTimer = setTimeout(() => {
      if (aora.classList.contains('vibin'))
        aora.classList.add('vibin-hard');
      vibinTimer = null;
    }, 10000);
  }
  updateIdleState();
};

// ── Caps lock → startled ────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.getModifierState('CapsLock')) {
    setState('startled');
    window.nanopet.interact('shake').catch(console.error);
  }
});

// ── Mouse tracking → pupils follow cursor ───────────────────────────
let mouseMoving = false;
let mouseMoveTimeout;

document.addEventListener('mousemove', (e) => {
  mouseMoving = true;
  clearTimeout(mouseMoveTimeout);
  mouseMoveTimeout = setTimeout(() => { mouseMoving = false; }, 1000);

  pupils.forEach(pupil => {
    const eye  = pupil.parentElement;
    const rect = eye.getBoundingClientRect();
    const angle = Math.atan2(
      e.clientY - (rect.top  + rect.height / 2),
      e.clientX - (rect.left + rect.width  / 2)
    );
    pupil.style.transform =
      `translate(${Math.cos(angle) * 8}px, ${Math.sin(angle) * 8}px)`;
  });
});

// ── Sleepy idle timer ───────────────────────────────────────────────
let sleepyTimer;

function resetSleepyTimer() {
  clearTimeout(sleepyTimer);
  if (aora.classList.contains('sleepy')) setState('happy');
  sleepyTimer = setTimeout(() => {
    if (!aora.classList.contains('vibin')) setState('sleepy');
  }, 5000);
}

document.addEventListener('keydown', resetSleepyTimer);
document.addEventListener('mousemove', resetSleepyTimer);
document.addEventListener('click',     resetSleepyTimer);
resetSleepyTimer();

// ── External state listeners ────────────────────────────────────────
window.nanopet.onWeatherState(({ condition, windSpeed, temperature }) => {
  document.body.dataset.weather = condition;
  document.body.dataset.windSpeed = windSpeed;
  document.body.dataset.temperature = temperature;
  weatherUI.querySelector('img').src = `assets/${condition}.svg`
  weatherUI.querySelector('span').innerHTML = `${Math.round(temperature)}°F`
});

window.nanopet.onSpotifyState(state => {
  setState(state.isPlaying ? 'vibin' : 'sleepy');
});

let lastCI = null;
let lastPRTitles = new Set();

window.nanopet.onGitHubState(({ pr, ci }) => {
  if      (ci === 'failure')  setState('annoyed');
  else if (pr.openCount > 0)  setState('anxious');
  else if (ci === 'success')  setState('happy');
  window.nanopet.interact('github-poll').catch(console.error);

  // CI change notification
  if (ci !== lastCI && ci !== 'none' && ci !== 'pending') {
    const msgs = { success: 'Build passing on main', failure: 'Build failed on main' };
    addNotification('GITHUB / CI', msgs[ci]);
  }
  lastCI = ci;

  // New PR notifications
  for (const { number, title, author, reviewState } of pr.prs) {
    if (!lastPRTitles.has(title)) {
      const label = reviewState === 'draft' ? 'draft' : 'open';
      addNotification('GITHUB / PR', `[${label}] ${title} — ${author}`, false, [
        {
          label: 'Merge',
          onClick: async (btn) => {
            btn.textContent = '...';
            btn.disabled = true;
            try {
              const ok = await window.nanopet.mergePR(number);
              btn.textContent = ok ? 'Merged ✓' : 'Failed';
            } catch {
              btn.textContent = 'Failed';
            }
          }
        }
      ]);
    }
  }
  lastPRTitles = new Set(pr.prs.map(p => p.title));
});

const notifiedAllDay = new Set();
const notifiedTimed = new Set();

window.nanopet.onCalendarState((events) => {
  events.forEach(event => {
    const isAllDay = !event.start.includes('T');

    if (isAllDay) {
      if (!notifiedAllDay.has(event.title)) {
        notifiedAllDay.add(event.title);
        addNotification('calendar', `All day: ${event.title}`);
        window.nanopet.interact('calendar-alert').catch(console.error);
      }
      return;
    }

    const key = `${event.title}|${event.start}`;
    if (!notifiedTimed.has(key)) {
      notifiedTimed.add(key);
      const start = new Date(event.start);
      const timeStr = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      addNotification('calendar', `${timeStr} - ${event.title}`);
      window.nanopet.interact('calendar-alert').catch(console.error);
    }
  });
});

window.nanopet.onAgentMessage((message) => {
  addNotification('aora', message, true); // gold card
  window.nanopet.interact('agent-speak').catch(console.error); // transaction fires
});

// ══ IDLE PERSONALITY SYSTEM ═════════════════════════════════════════

const idle = {
  isActive:    false,
  isAttentive: false,
  timer:       null,
  leaveTimer:  null,
  last:        null,
};

function canBob() {
  const cl = aora.classList;
  return !idle.isAttentive && !cl.contains('vibin') && !cl.contains('sleepy');
}

function canBehave() {
  const cl = aora.classList;
  return !idle.isAttentive && !cl.contains('vibin') && !cl.contains('startled');
}

function updateIdleState() {
  if (canBob()) {
    pet.classList.add('idle-bob');
  } else {
    pet.classList.remove('idle-bob');
  }

  if (canBehave()) {
    if (!idle.isActive) {
      idle.isActive = true;
      scheduleNext();
    }
  } else {
    idle.isActive = false;
    clearTimeout(idle.timer);
  }
}

// ── Behavior scheduler ──────────────────────────────────────────────
const BEHAVIORS = ['yawn', 'lookAround', 'slowBlink', 'headTilt', 'sigh', 'squint'];

function scheduleNext() {
  clearTimeout(idle.timer);
  idle.timer = setTimeout(() => {
    if (!idle.isActive) return;
    const pool = BEHAVIORS.filter(b => b !== idle.last);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    idle.last = pick;
    BEHAVIORS_MAP[pick](() => {
      if (idle.isActive) scheduleNext();
    });
  }, 6000 + Math.random() * 14000);
}

// ── Behavior: Yawn ──────────────────────────────────────────────────
function doYawn(done) {
  if (aora.classList.contains('vibin') ||
      aora.classList.contains('sleepy')) { done(); return; }

  eyes.forEach(e => {
    e.style.transformOrigin = 'center';
    e.style.transition = 'transform 0.45s ease-in-out';
  });
  setTimeout(() => {
    eyes.forEach(e => { e.style.transform = 'scaleY(0.28)'; });
  }, 50);

  mouth.style.transition = 'all 0.55s ease-in-out';
  setTimeout(() => {
    mouth.style.width        = '78px';
    mouth.style.height       = '48px';
    mouth.style.borderRadius = '0 0 78px 78px';
  }, 250);

  setTimeout(() => {
    eyes.forEach(e => {
      e.style.transform = '';
      setTimeout(() => {
        e.style.transition      = '';
        e.style.transformOrigin = '';
      }, 450);
    });
    mouth.style.transition   = 'all 1.1s ease-in-out';
    mouth.style.width        = '';
    mouth.style.height       = '';
    mouth.style.borderRadius = '';
    setTimeout(() => { mouth.style.transition = ''; done(); }, 1100);
  }, 1500);
}

// ── Behavior: Look around ───────────────────────────────────────────
function doLookAround(done) {
  if (aora.classList.contains('sleepy') ||
      aora.classList.contains('vibin')  || mouseMoving) { done(); return; }

  const t = 500;
  pupils.forEach(p => { p.style.transition = `transform ${t}ms ease-in-out`; });
  pupils.forEach(p => { p.style.transform = 'translate(-13px, 0)'; });

  setTimeout(() => {
    pupils.forEach(p => { p.style.transform = 'translate(13px, 0)'; });
    setTimeout(() => {
      pupils.forEach(p => { p.style.transform = 'translate(0, 0)'; });
      setTimeout(() => {
        pupils.forEach(p => { p.style.transition = ''; });
        done();
      }, t);
    }, t + 450);
  }, t + 450);
}

// ── Behavior: Slow blink ────────────────────────────────────────────
function doSlowBlink(done) {
  eyes.forEach(e => {
    e.classList.add('slow-blinking');
    e.addEventListener('animationend', () => e.classList.remove('slow-blinking'), { once: true });
  });
  setTimeout(done, 900);
}

// ── Behavior: Head tilt ─────────────────────────────────────────────
// Uses transform:rotate which composes with idle-bob's translate property
function doHeadTilt(done) {
  const deg = (5 + Math.random() * 4) * (Math.random() < 0.5 ? -1 : 1);
  pet.style.transition = 'transform 0.5s ease-in-out';
  pet.style.transform  = `rotate(${deg}deg)`;
  setTimeout(() => {
    pet.style.transform = 'rotate(0deg)';
    setTimeout(() => {
      pet.style.transition = '';
      pet.style.transform  = '';
      done();
    }, 500);
  }, 1100);
}

// ── Behavior: Sigh ──────────────────────────────────────────────────
function doSigh(done) {
  pet.classList.remove('idle-bob');
  pet.classList.add('sighing');
  pet.addEventListener('animationend', () => {
    pet.classList.remove('sighing');
    if (idle.isActive && canBob()) pet.classList.add('idle-bob');
    done();
  }, { once: true });
}

// ── Behavior: Squint and refocus ────────────────────────────────────
function doSquint(done) {
  if (aora.classList.contains('vibin')) { done(); return; }
  eyes.forEach(e => {
    e.classList.add('squinting');
    e.addEventListener('animationend', () => e.classList.remove('squinting'), { once: true });
  });
  setTimeout(done, 1200);
}

const BEHAVIORS_MAP = {
  yawn: doYawn, lookAround: doLookAround, slowBlink: doSlowBlink,
  headTilt: doHeadTilt, sigh: doSigh, squint: doSquint,
};

// ══ ATTENTIVE SYSTEM ════════════════════════════════════════════════

function onUserPresent() {
  clearTimeout(idle.leaveTimer);
  if (idle.isAttentive) return;
  idle.isAttentive = true;
  idle.isActive    = false;
  clearTimeout(idle.timer);

  pet.classList.remove('idle-bob');
  pet.classList.add('attentive');

  // Center pupils — normal tracking resumes on next mousemove
  pupils.forEach(p => {
    p.style.transition = 'transform 0.35s ease-in-out';
    p.style.transform  = 'translate(0, 0)';
    setTimeout(() => { p.style.transition = ''; }, 350);
  });
}

function onUserLeft() {
  clearTimeout(idle.leaveTimer);
  idle.leaveTimer = setTimeout(() => {
    idle.isAttentive = false;
    pet.classList.remove('attentive');
    updateIdleState();
  }, 2000);
}

document.documentElement.addEventListener('mouseenter', onUserPresent);
document.documentElement.addEventListener('mouseleave', onUserLeft);
// Catch cursor already inside on load
document.documentElement.addEventListener('mousemove', onUserPresent, { once: true });

// ── Clock ───────────────────────────────────────────────────────────
const clockEl = document.getElementById('clock');

function updateClock() {
  const now = new Date();
  const h = now.getHours() % 12 || 12;
  const m = now.getMinutes().toString().padStart(2, '0');
  clockEl.textContent = `${h}:${m}`;
}

updateClock();
// Sync tick to the next minute boundary, then fire every 60s
(function scheduleClock() {
  const now = new Date();
  setTimeout(() => { updateClock(); setInterval(updateClock, 60000); },
    (60 - now.getSeconds()) * 1000 - now.getMilliseconds());
})();

// Boot
updateIdleState();
