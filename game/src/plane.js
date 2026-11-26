// SKYLINE RUN — the aircraft, built from primitives.
// A single-prop bush plane: red fuselage, cream wings, tail fin, a spinning
// propeller, landing gear and a glass canopy. The group is posed by the
// flight model each frame; the propeller spin and control-surface flex are
// animated here so the plane always looks flown, not parked.
const Plane = (() => {
  let group = null;
  let propeller = null;
  let leftAileron = null;
  let rightAileron = null;
  let elevator = null;
  let beacon = null;
  let beaconTime = 0;

  function material(color, opts) {
    return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
  }

  function buildPlane() {
    group = new THREE.Group();
    const red = material(0xc23b2e);
    const cream = material(0xf2ead8);
    const dark = material(0x2e3138);
    const glass = new THREE.MeshLambertMaterial({ color: 0x9fd4e8, transparent: true, opacity: 0.75 });

    // Fuselage: a tapered cylinder pointing forward (-Z is forward).
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 7.6, 12), red);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.z = 0.4;
    group.add(fuselage);
    // Nose cone and engine cowling.
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.15, 1.1, 12), dark);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = -3.6;
    group.add(nose);
    // Canopy.
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), glass);
    canopy.scale.set(0.9, 0.75, 1.7);
    canopy.position.set(0, 0.85, -0.4);
    group.add(canopy);
    // Main wing (high wing) with a cream stripe.
    const wing = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.28, 2.1), cream);
    wing.position.set(0, 0.95, -0.5);
    group.add(wing);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.3, 0.4), red);
    stripe.position.set(0, 0.95, -1.2);
    group.add(stripe);
    // Ailerons at the wing tips.
    leftAileron = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.9), red);
    leftAileron.position.set(-5.4, 0.95, 0.35);
    group.add(leftAileron);
    rightAileron = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.9), red);
    rightAileron.position.set(5.4, 0.95, 0.35);
    group.add(rightAileron);
    // Tail: horizontal stabiliser, elevator and vertical fin.
    const stab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 1.4), cream);
    stab.position.set(0, 0.35, 3.9);
    group.add(stab);
    elevator = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 0.7), red);
    elevator.position.set(0, 0.35, 4.75);
    group.add(elevator);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 1.9), red);
    fin.position.set(0, 1.3, 3.8);
    group.add(fin);
    // Propeller: hub plus two blades, spins around Z. The blades get their
    // own material so the cockpit view can fade them to a spin blur.
    propeller = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 10), dark);
    hub.rotation.x = Math.PI / 2;
    propeller.add(hub);
    const bladeMat = material(0x2e3138);
    bladeMat.transparent = true;
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 0.12), bladeMat);
      blade.position.y = s * 1.7;
      propeller.add(blade);
    }
    // Translucent spin-blur disc: what a fast propeller looks like.
    const blurMat = new THREE.MeshBasicMaterial({
      color: 0x1c1e22, transparent: true, opacity: 0.05, side: THREE.DoubleSide,
    });
    const blur = new THREE.Mesh(new THREE.CircleGeometry(3.5, 24), blurMat);
    propeller.add(blur);
    propeller.userData.bladeMat = bladeMat;
    propeller.userData.blurMat = blurMat;
    propeller.position.z = -4.35;
    group.add(propeller);
    // Fixed landing gear with two wheels and a tail wheel.
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 6), dark);
      strut.position.set(s * 1.1, -1.15, -0.6);
      strut.rotation.z = s * 0.35;
      group.add(strut);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(s * 1.35, -1.85, -0.6);
      group.add(wheel);
    }
    // Red anti-collision beacon on the tail.
    beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff2020 }),
    );
    beacon.position.set(0, 2.6, 3.8);
    group.add(beacon);
    // Registration on the fuselage side, drawn as a canvas texture.
    const label = makeLabelTexture('SKYLINE RUN · N-57');
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.7),
      new THREE.MeshBasicMaterial({ map: label, transparent: true }),
    );
    plate.position.set(0, 0.15, 4.19);
    plate.rotation.y = Math.PI;
    group.add(plate);
    group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return group;
  }

  function makeLabelTexture(text) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 80;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 80);
    g.fillStyle = '#f2ead8';
    g.font = 'bold 44px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 42);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  return {
    build(scene) {
      buildPlane();
      scene.add(group);
      return group;
    },
    // Pose the plane from the flight state and animate the moving parts.
    pose(state, dt) {
      if (!group) return;
      group.position.set(state.x, state.y, state.z);
      group.rotation.set(state.pitch, state.heading, state.roll, 'YXZ');
      const spin = (state.throttle * 26 + 4) * dt;
      propeller.rotation.z += spin;
      // From the cockpit a spinning propeller is a faint blur, not solid blades.
      const inCockpit = state.camera === 'cockpit';
      propeller.userData.bladeMat.opacity = inCockpit ? 0.12 : 1.0;
      propeller.userData.blurMat.opacity = inCockpit ? 0.10 : 0.05;
      leftAileron.rotation.x = -state.roll * 0.35;
      rightAileron.rotation.x = state.roll * 0.35;
      elevator.rotation.x = -state.pitch * 0.4;
      beaconTime += dt;
      beacon.material.color.setHex(Math.sin(beaconTime * 6) > 0 ? 0xff2020 : 0x551010);
    },
  };
})();
