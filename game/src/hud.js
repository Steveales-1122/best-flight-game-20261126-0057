// SKYLINE RUN — the heads-up display.
// DOM instruments: altitude, speed, heading, fuel, score, ring counter,
// timer, a canvas artificial horizon, and the message banner. All values
// are written here and nowhere else, so the HUD always matches the state.
const Hud = (() => {
  let els = {};
  let horizonCtx = null;
  let lastValues = {};

  function $(id) { return document.getElementById(id); }

  function build() {
    els = {
      alt: $('hud-alt'), spd: $('hud-spd'), hdg: $('hud-hdg'),
      fuel: $('hud-fuel'), fuelBar: $('fuel-bar'),
      score: $('hud-score'), rings: $('hud-rings'), time: $('hud-time'),
      banner: $('banner'), bannerSub: $('banner-sub'),
      overlay: $('overlay'), overlayTitle: $('overlay-title'),
      overlayText: $('overlay-text'), mode: $('hud-mode'),
      throttleBar: $('throttle-bar'), warn: $('hud-warn'),
    };
    const horizon = $('horizon');
    if (horizon) horizonCtx = horizon.getContext('2d');
  }

  function setText(el, value) {
    if (el && lastValues[el.id] !== value) {
      el.textContent = value;
      lastValues[el.id] = value;
    }
  }

  function compass(heading) {
    const deg = ((heading * 180 / Math.PI) % 360 + 360) % 360;
    const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return `${String(Math.round(deg)).padStart(3, '0')}° ${points[Math.round(deg / 45) % 8]}`;
  }

  function drawHorizon(pitch, roll) {
    if (!horizonCtx) return;
    const g = horizonCtx;
    const W = 150; const H = 150;
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.arc(W / 2, H / 2, 70, 0, Math.PI * 2);
    g.clip();
    g.translate(W / 2, H / 2);
    g.rotate(-roll);
    const pitchPx = pitch * 90;
    g.translate(0, pitchPx);
    g.fillStyle = '#3f8fd2';
    g.fillRect(-90, -180, 180, 180);
    g.fillStyle = '#8a6a42';
    g.fillRect(-90, 0, 180, 180);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(-90, 0); g.lineTo(90, 0); g.stroke();
    g.restore();
    // Fixed wings marker and bezel.
    g.strokeStyle = '#ffd24a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(W / 2 - 34, H / 2); g.lineTo(W / 2 - 10, H / 2);
    g.moveTo(W / 2 + 10, H / 2); g.lineTo(W / 2 + 34, H / 2);
    g.moveTo(W / 2, H / 2 - 4); g.lineTo(W / 2, H / 2 + 4);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(W / 2, H / 2, 70, 0, Math.PI * 2);
    g.stroke();
  }

  return {
    build,
    update(state) {
      setText(els.alt, `${Math.max(0, Math.round(state.y * 3.28))} ft`);
      setText(els.spd, `${Math.round(state.speed * 1.94)} kt`);
      setText(els.hdg, compass(state.heading));
      setText(els.fuel, `${Math.max(0, Math.ceil(state.fuel))}%`);
      setText(els.score, String(state.score));
      setText(els.rings, `${state.ringsPassed} / ${state.ringsTotal}`);
      const t = Math.max(0, state.timeLeft);
      setText(els.time, `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
      setText(els.mode, state.autopilot ? 'AUTO' : state.camera === 'cockpit' ? 'COCKPIT' : 'CHASE');
      if (els.fuelBar) els.fuelBar.style.width = `${Math.max(0, state.fuel)}%`;
      if (els.throttleBar) els.throttleBar.style.width = `${Math.round(state.throttle * 100)}%`;
      if (els.fuelBar) {
        els.fuelBar.style.background = state.fuel < 25 ? '#e5484d' : state.fuel < 50 ? '#f5a524' : '#37d67a';
      }
      if (els.warn) {
        const warn = state.speed < SKY.flight.minSpeed + 6 && state.y > 8 ? 'STALL — THROTTLE UP' :
          state.fuel < 20 ? 'LOW FUEL' : state.timeLeft < 30 ? 'TIME LOW' : '';
        setText(els.warn, warn);
      }
      drawHorizon(state.pitch, state.roll);
    },
    showBanner(title, sub, sticky) {
      if (!els.banner) return;
      els.banner.style.display = 'block';
      setText($('banner-title'), title);
      setText(els.bannerSub, sub || '');
      if (!sticky) {
        clearTimeout(this._bannerTimer);
        this._bannerTimer = setTimeout(() => { els.banner.style.display = 'none'; }, 2600);
      }
    },
    hideBanner() { if (els.banner) els.banner.style.display = 'none'; },
    showOverlay(title, text, button) {
      if (!els.overlay) return;
      els.overlay.style.display = 'flex';
      setText(els.overlayTitle, title);
      setText(els.overlayText, text);
      const btn = $('overlay-btn');
      if (btn) btn.textContent = button || 'FLY AGAIN  (R)';
    },
    hideOverlay() { if (els.overlay) els.overlay.style.display = 'none'; },
  };
})();
