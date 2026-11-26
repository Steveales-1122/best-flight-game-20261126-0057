// SKYLINE RUN — the game itself: flight model, states, cameras, autopilot.
// States: 'title' (attract mode, autopilot flies the course), 'flying',
// 'won', 'crashed', 'landed', 'failed'. Any flight control ends the
// attract mode and hands the plane to the pilot.
const Game = (() => {
  const F = SKY.flight;
  let scene, camera, renderer, clouds;
  let state = null;
  let clock = null;
  let paused = false;
  let nearMissGiven = false;
  let elapsed = 0;

  function freshState() {
    return {
      x: SKY.runway.x, y: 2.2, z: SKY.runway.z + 260,
      heading: 0, pitch: 0, roll: 0,
      speed: 0, throttle: 0.55,
      fuel: F.fuelStart, score: 0,
      ringsPassed: 0, ringsTotal: SKY.rings.length,
      timeLeft: F.timeLimit, mode: 'title',
      autopilot: true, camera: 'chase',
    };
  }

  function forwardVector(s) {
    const cp = Math.cos(s.pitch);
    return {
      x: -Math.sin(s.heading) * cp,
      y: Math.sin(s.pitch),
      z: -Math.cos(s.heading) * cp,
    };
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function applyShotPreset(shot) {
    // Deterministic opening frames for the screenshots. The plane is put
    // mid-flight with the autopilot holding the shot, overlay hidden.
    const presets = {
      // Each preset sits a few hundred metres out from its next gate,
      // heading straight at it, so the gate is in frame and the bank is ~0.
      cover: { x: 0, y: 165, z: -80, heading: 0.0, pitch: 0.02, throttle: 0.72, speed: 70, camera: 'chase' },
      cockpit: { x: 300, y: 200, z: -350, heading: -0.27, pitch: 0.02, throttle: 0.75, speed: 74, camera: 'cockpit' },
      ring: { x: 650, y: 240, z: -750, heading: -2.49, pitch: 0.03, throttle: 0.7, speed: 68, camera: 'chase' },
      vista: { x: 1100, y: 350, z: 500, heading: 2.44, pitch: -0.02, throttle: 0.6, speed: 62, camera: 'chase' },
    };
    const p = presets[shot];
    if (!p) return false;
    Object.assign(state, p);
    state.mode = 'flying';
    state.autopilot = true;
    state.ringsPassed = shot === 'cover' ? 0 : shot === 'cockpit' ? 1 : shot === 'ring' ? 2 : 4;
    // Fast-forward the ring course to match the shot's story.
    Rings.reset();
    for (let i = 0; i < state.ringsPassed; i++) Rings.checkPass(SKY.rings[i][0], SKY.rings[i][1], SKY.rings[i][2]);
    Hud.hideOverlay();
    return true;
  }

  function reset() {
    state = freshState();
    Rings.reset();
    nearMissGiven = false;
    elapsed = 0;
    Hud.hideBanner();
    Hud.showOverlay(
      'SKYLINE RUN',
      'Fly the bush plane through all 8 rings over Millbrook valley before the fuel runs out. Arrows steer, W/S throttle, C camera, R restart.',
      'TAKE OFF  (press any key)',
    );
  }

  function endMission(kind) {
    state.mode = kind;
    state.autopilot = false;
    if (kind === 'won') {
      const bonus = Math.round(state.timeLeft) + Math.round(state.fuel);
      state.score += SKY.score.winBonus + bonus;
      AudioSys.winFanfare();
      Hud.showOverlay('COURSE COMPLETE!', `All 8 rings flown. Score ${state.score} — time + fuel bonus ${SKY.score.winBonus + bonus}. Millbrook salutes you, pilot.`, 'FLY IT AGAIN  (R)');
    } else if (kind === 'crashed') {
      AudioSys.crashThud();
      Hud.showOverlay('CRASHED', `The plane came down in the valley. Rings flown: ${state.ringsPassed} of 8. Score ${state.score}.`, 'TRY AGAIN  (R)');
    } else if (kind === 'landed') {
      state.score += 150;
      AudioSys.winFanfare();
      Hud.showOverlay('LANDED SAFELY', `Wheels down on the runway at Millbrook. Landing bonus +150. Score ${state.score}.`, 'FLY AGAIN  (R)');
    } else if (kind === 'failed') {
      Hud.showOverlay('OUT OF TIME', `The clock ran out with ${state.ringsPassed} of 8 rings flown. Score ${state.score}.`, 'TRY AGAIN  (R)');
    }
    Hud.update(state);
  }

  function stepAutopilot(dt) {
    const gate = Rings.next();
    const s = state;
    if (!gate) { s.throttle = 0.5; return; }
    const tx = gate.position.x, ty = gate.position.y, tz = gate.position.z;
    const dx = tx - s.x, dy = ty - s.y, dz = tz - s.z;
    const desiredHeading = Math.atan2(-dx, -dz);
    const hDiff = angleDiff(desiredHeading, s.heading);
    const targetRoll = Math.max(-0.7, Math.min(0.7, hDiff * 1.0));
    s.roll += (targetRoll - s.roll) * Math.min(1, dt * 2.2);
    const horiz = Math.hypot(dx, dz);
    const desiredPitch = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, horiz) * 1.7));
    s.pitch += (desiredPitch - s.pitch) * Math.min(1, dt * 1.8);
    s.throttle = s.speed < 55 ? 0.85 : 0.68;
    // Takeoff: hold the runway until there is flying speed, then rotate.
    if (s.speed < 30) s.pitch = 0;
  }

  function stepManual(dt) {
    const s = state;
    const rollIn = Input.rollInput();
    const pitchIn = Input.pitchInput();
    const thrIn = Input.throttleInput();
    const targetRoll = rollIn * F.maxBank;
    s.roll += (targetRoll - s.roll) * Math.min(1, dt * 3.2);
    const targetPitch = pitchIn * F.maxPitch;
    s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * 2.6);
    s.throttle = Math.max(0, Math.min(1, s.throttle + thrIn * F.throttleStep * dt));
    const mouse = Input.consumeMouse();
    if (mouse.dx || mouse.dy) {
      s.roll = Math.max(-F.maxBank, Math.min(F.maxBank, s.roll - mouse.dx * 0.0022));
      s.pitch = Math.max(-F.maxPitch, Math.min(F.maxPitch, s.pitch + mouse.dy * 0.0016));
    }
    if (s.fuel <= 0) s.throttle = 0;
  }

  function stepFlight(dt) {
    const s = state;
    // Turn follows the bank; climbing bleeds speed, diving gains it.
    s.heading += s.roll * F.turnRate * dt;
    const targetSpeed = F.minSpeed + s.throttle * (F.maxSpeed - F.minSpeed);
    s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 0.9);
    s.speed -= Math.sin(s.pitch) * 9 * dt;
    if (s.speed < 12) s.speed = 12;
    // Stall: too slow with the nose up and the wing gives up.
    if (s.speed < F.minSpeed + 4 && s.pitch > 0.15) {
      s.pitch -= dt * 0.5;
    }
    const fwd = forwardVector(s);
    s.x += fwd.x * s.speed * dt;
    s.y += fwd.y * s.speed * dt;
    s.z += fwd.z * s.speed * dt;
    // Stay inside the valley.
    const edge = SKY.worldSize / 2 - 60;
    s.x = Math.max(-edge, Math.min(edge, s.x));
    s.z = Math.max(-edge, Math.min(edge, s.z));
    if (s.y > 900) s.y = 900;
    // Fuel and clock.
    s.fuel = Math.max(0, s.fuel - s.throttle * F.fuelBurn * dt);
    s.timeLeft -= dt;
    if (s.timeLeft <= 0 && s.mode === 'flying') { endMission('failed'); return; }
    // Rings.
    const result = Rings.checkPass(s.x, s.y, s.z);
    if (result === 'ring') {
      s.score += SKY.score.ring;
      s.ringsPassed = Rings.nextIndex();
      nearMissGiven = false;
      AudioSys.ringChime();
      Hud.showBanner(`RING ${s.ringsPassed} / ${s.ringsTotal}`, `+${SKY.score.ring} points — ${s.ringsTotal - s.ringsPassed} to go`);
      if (Rings.allPassed()) { endMission('won'); return; }
    } else if (result === 'near' && !nearMissGiven) {
      nearMissGiven = true;
      s.score += SKY.score.nearMiss;
      AudioSys.nearMiss();
      Hud.showBanner('NEAR MISS', `Clipped the gate — +${SKY.score.nearMiss}`);
    }
    // Ground contact.
    const ground = Terrain.groundHeight(s.x, s.z);
    if (s.y <= ground + 1.4) {
      s.y = ground + 1.4;
      const onRunway = Math.abs(s.x - SKY.runway.x) < SKY.runway.width &&
        Math.abs(s.z - SKY.runway.z) < SKY.runway.length / 2;
      const gentle = Math.abs(s.pitch) < 0.12 && s.speed < 52 && s.fuel < 98;
      if (onRunway && gentle && s.mode === 'flying') { endMission('landed'); return; }
      if (s.mode === 'flying') { endMission('crashed'); return; }
    }
  }

  function updateCamera(dt) {
    const s = state;
    const fwd = forwardVector(s);
    if (s.camera === 'cockpit') {
      // Sit just above the canopy, looking over the nose at the ring ahead.
      camera.position.set(
        s.x - fwd.x * 0.8,
        s.y + 2.0,
        s.z - fwd.z * 0.8,
      );
      camera.lookAt(s.x + fwd.x * 120, s.y + fwd.y * 120 - 4, s.z + fwd.z * 120);
      camera.rotation.z += s.roll * 0.55;
    } else {
      const dist = SKY.camera.chaseDistance;
      const h = SKY.camera.chaseHeight;
      const tx = s.x - fwd.x * dist;
      const ty = s.y - fwd.y * dist + h;
      const tz = s.z - fwd.z * dist;
      camera.position.x += (tx - camera.position.x) * Math.min(1, dt * 5);
      camera.position.y += (ty - camera.position.y) * Math.min(1, dt * 5);
      camera.position.z += (tz - camera.position.z) * Math.min(1, dt * 5);
      // Keep the camera out of the hills.
      const minY = Terrain.groundHeight(camera.position.x, camera.position.z) + 3;
      if (camera.position.y < minY) camera.position.y = minY;
      camera.lookAt(s.x + fwd.x * 14, s.y + fwd.y * 14 + 1, s.z + fwd.z * 14);
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    elapsed += dt;
    if (Input.wasPressed('KeyP')) {
      paused = !paused;
      Hud.showBanner(paused ? 'PAUSED' : 'FLYING', paused ? 'Press P to resume' : '');
    }
    if (Input.wasPressed('KeyR')) { reset(); Input.endFrame(); return; }
    if (Input.wasPressed('KeyC')) {
      state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
      AudioSys.click();
    }
    if (Input.wasPressed('KeyM')) AudioSys.setMuted(!AudioSys.isMuted());
    if (!paused) {
      // First flight input ends attract mode and hides the title.
      if (state.mode === 'title' && Input.hasControl()) {
        state.mode = 'flying';
        state.autopilot = false;
        Hud.hideOverlay();
        AudioSys.unlock();
        Hud.showBanner('SKYLINE RUN', 'Fly through the gold ring!');
      }
      if (state.mode === 'title' || state.mode === 'flying') {
        if (state.autopilot) stepAutopilot(dt); else stepManual(dt);
        stepFlight(dt);
      }
      if (state.mode === 'flying' || state.mode === 'title') {
        Plane.pose(state, dt);
        Rings.pulse(elapsed);
        Rings.PlaneCameraTarget.x = state.x;
        Rings.PlaneCameraTarget.y = state.y;
        Rings.PlaneCameraTarget.z = state.z;
        if (clouds) {
          clouds.children.forEach((c) => {
            c.position.x += c.userData.drift * dt;
            if (c.position.x > SKY.worldSize / 2) c.position.x = -SKY.worldSize / 2;
          });
        }
        AudioSys.updateEngine(state.throttle, state.speed);
        updateCamera(dt);
        Hud.update(state);
      }
    }
    renderer.render(scene, camera);
    Input.endFrame();
  }

  function start(shot) {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 9000);
    camera.position.set(0, 60, 560);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('game-canvas').appendChild(renderer.domElement);
    clouds = Terrain.build(scene);
    Plane.build(scene);
    Rings.build(scene);
    Hud.build();
    clock = new THREE.Clock();
    reset();
    const params = new URLSearchParams(window.location.search);
    const shotName = shot || params.get('shot');
    if (shotName) {
      if (applyShotPreset(shotName)) {
        Hud.hideOverlay();
      }
    }
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    document.addEventListener('pointerdown', () => AudioSys.unlock(), { once: true });
    window.addEventListener('keydown', () => AudioSys.unlock(), { once: true });
    window.__skylineReady = true;
    // Read-only debug surface for play-testing (state + sim clock).
    window.__skyline = {
      state: () => ({
        x: state.x, y: state.y, z: state.z, heading: state.heading,
        pitch: state.pitch, roll: state.roll, speed: state.speed,
        throttle: state.throttle, fuel: state.fuel, score: state.score,
        ringsPassed: state.ringsPassed, mode: state.mode, autopilot: state.autopilot,
      }),
      simTime: () => elapsed,
    };
    frame();
  }

  return { start };
})();
