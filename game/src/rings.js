// SKYLINE RUN — the ring course.
// Eight glowing gates from the runway over the river, town and mountain
// pass. The next gate pulses gold, passed gates turn green, later gates
// stay cool blue. Flying through a gate's disc scores; clipping its rim
// is a near miss.
const Rings = (() => {
  const gates = [];
  let nextIndex = 0;

  function build(scene) {
    SKY.rings.forEach((def, i) => {
      const [x, y, z, r] = def;
      const group = new THREE.Group();
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(r, 2.2, 12, 40),
        new THREE.MeshBasicMaterial({ color: 0x3fa7ff }),
      );
      group.add(torus);
      // Inner glow disc, faint so the gate reads at distance.
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(r - 2, 32),
        new THREE.MeshBasicMaterial({
          color: 0x3fa7ff, transparent: true, opacity: 0.07, side: THREE.DoubleSide,
        }),
      );
      group.add(disc);
      // Number board floating above the gate.
      const board = makeNumberTexture(String(i + 1));
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 14),
        new THREE.MeshBasicMaterial({ map: board, transparent: true, side: THREE.DoubleSide }),
      );
      plate.position.y = r + 12;
      group.add(plate);
      group.position.set(x, y, z);
      group.userData = { index: i, radius: r, torus, disc, plate, passed: false };
      scene.add(group);
      gates.push(group);
    });
    updateColours();
  }

  function makeNumberTexture(text) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fillStyle = 'rgba(10,20,40,0.85)';
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#ffd24a';
    g.stroke();
    g.fillStyle = '#ffd24a';
    g.font = 'bold 64px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 68);
    return new THREE.CanvasTexture(c);
  }

  function updateColours() {
    gates.forEach((gate, i) => {
      const u = gate.userData;
      let col = 0x3fa7ff; // later gate: blue
      if (u.passed) col = 0x37d67a; // passed: green
      if (i === nextIndex) col = 0xffc93c; // next gate: gold
      u.torus.material.color.setHex(col);
      u.disc.material.color.setHex(col);
    });
  }

  function pulse(time) {
    // The next gate breathes so the pilot can spot it from far away.
    const gate = gates[nextIndex];
    if (!gate) return;
    const s = 1 + Math.sin(time * 3.2) * 0.045;
    gate.scale.set(s, s, s);
    gate.lookAt(PlaneCameraTarget.x, PlaneCameraTarget.y, PlaneCameraTarget.z);
  }

  // A shared mutable target the game writes each frame so gates can face it.
  const PlaneCameraTarget = { x: 0, y: 150, z: 0 };

  return {
    PlaneCameraTarget,
    build,
    pulse,
    count() { return gates.length; },
    next() { return gates[nextIndex] || null; },
    nextIndex() { return nextIndex; },
    reset() {
      nextIndex = 0;
      gates.forEach((g) => { g.userData.passed = false; g.scale.set(1, 1, 1); });
      updateColours();
    },
    // Returns 'ring' | 'near' | null for the plane position this frame.
    checkPass(px, py, pz) {
      const gate = gates[nextIndex];
      if (!gate) return null;
      const u = gate.userData;
      const dx = px - gate.position.x;
      const dy = py - gate.position.y;
      const dz = pz - gate.position.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // Must cross the gate's plane: use distance to centre; the gate is
      // wide and the plane is fast, so a centre-distance test is forgiving
      // and reads fairly at 60 fps.
      if (dist < u.radius * 0.85) {
        u.passed = true;
        nextIndex += 1;
        updateColours();
        return 'ring';
      }
      if (dist < u.radius + 26) return 'near';
      return null;
    },
    allPassed() { return nextIndex >= gates.length; },
  };
})();
