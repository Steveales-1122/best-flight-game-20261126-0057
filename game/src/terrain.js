// SKYLINE RUN — the world: terrain, runway, river, town, mountains, clouds.
// All geometry is built from primitives and a height function shared with
// the flight model, so what you see is exactly what you can crash into.
// The ground is a displaced plane with vertex colours: green valleys, a
// sandy riverbed, grey rock high up and white snow on the peaks.
const Terrain = (() => {
  const SIZE = SKY.worldSize;
  const SEGMENTS = 128;

  // Rolling hills plus a mountain rim. Flat near the runway so takeoffs
  // and landings read clearly. Deterministic — no random seed.
  function groundHeight(x, z) {
    const r = Math.hypot(x, z);
    let h = 0;
    h += 14 * Math.sin(x * 0.0042 + 1.7) * Math.cos(z * 0.0038 - 0.6);
    h += 7 * Math.sin(x * 0.011 + z * 0.009);
    h += 3.5 * Math.sin(x * 0.027 - z * 0.021 + 2.0);
    // Mountain rim beyond ~1900 m.
    const rim = Math.max(0, (r - 1900) / 700);
    h += rim * rim * 260;
    // Flatten the runway strip.
    const dx = Math.abs(x - SKY.runway.x);
    const dz = Math.abs(z - SKY.runway.z);
    const flat = Math.max(0, 1 - Math.max(dx / 260, dz / 480));
    h *= (1 - flat * 0.96);
    return h;
  }

  // The river winds from the north-west hills to the south-east lake.
  function riverX(z) { return 620 * Math.sin(z * 0.0011 + 0.4) - 260; }

  function buildGround(scene) {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGrass = new THREE.Color(0x4f8f3a);
    const cGrassDry = new THREE.Color(0x7da24a);
    const cSand = new THREE.Color(0xc2a878);
    const cRock = new THREE.Color(0x8a8578);
    const cSnow = new THREE.Color(0xf2f5f7);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = groundHeight(x, z);
      pos.setY(i, h);
      const n = 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.043);
      tmp.copy(cGrass).lerp(cGrassDry, n * 0.28);
      if (Math.abs(x - riverX(z)) < 26 && h < 12) tmp.copy(cSand);
      if (h > 55) tmp.lerp(cRock, Math.min(1, (h - 55) / 60));
      if (h > 130) tmp.lerp(cSnow, Math.min(1, (h - 130) / 60));
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    scene.add(ground);
  }

  function buildRunway(scene) {
    const r = SKY.runway;
    const group = new THREE.Group();
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(r.width, r.length),
      new THREE.MeshLambertMaterial({ color: 0x3a3d42 }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(r.x, 0.6, r.z);
    group.add(strip);
    // Centre dashes.
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
    for (let d = -r.length / 2 + 40; d < r.length / 2 - 20; d += 46) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 22), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(r.x, 0.8, r.z + d);
      group.add(dash);
    }
    // Threshold bars and runway numbers.
    for (const end of [-1, 1]) {
      for (let k = -2; k <= 2; k++) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(4, 14), dashMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(r.x + k * 7, 0.8, r.z + end * (r.length / 2 - 22));
        group.add(bar);
      }
    }
    // Edge lights: small amber posts.
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffb020 });
    for (let d = -r.length / 2 + 10; d <= r.length / 2 - 10; d += 60) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 1.2), lightMat);
        post.position.set(r.x + side * (r.width / 2 + 3), 1.1, r.z + d);
        group.add(post);
      }
    }
    // A windsock and a little hangar beside the strip.
    const sockPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 14, 8),
      new THREE.MeshLambertMaterial({ color: 0xdddddd }),
    );
    sockPole.position.set(r.x + 60, 7, r.z + 180);
    group.add(sockPole);
    const sock = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 9, 8),
      new THREE.MeshLambertMaterial({ color: 0xff5a2a }),
    );
    sock.rotation.z = Math.PI / 2;
    sock.position.set(r.x + 65, 13.4, r.z + 180);
    group.add(sock);
    const hangar = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 34, 12, 1, false, 0, Math.PI),
      new THREE.MeshLambertMaterial({ color: 0x9aa5ad }),
    );
    hangar.rotation.z = Math.PI / 2;
    hangar.rotation.y = Math.PI / 2;
    hangar.position.set(r.x - 70, 0.5, r.z + 200);
    group.add(hangar);
    scene.add(group);
  }

  function buildRiver(scene) {
    // A flat blue ribbon following riverX, slightly above the ground.
    const points = [];
    for (let z = -SIZE / 2; z <= SIZE / 2; z += 80) points.push(new THREE.Vector3(riverX(z), 0, z));
    const curve = new THREE.CatmullRomCurve3(points);
    const ribbon = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 17, 6, false),
      new THREE.MeshLambertMaterial({ color: 0x2f7fc4 }),
    );
    ribbon.scale.y = 0.12; // flatten the tube into a ribbon
    ribbon.position.y = 3.2;
    scene.add(ribbon);
    // A small lake where the river ends.
    const lake = new THREE.Mesh(
      new THREE.CircleGeometry(150, 24),
      new THREE.MeshLambertMaterial({ color: 0x2f7fc4 }),
    );
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(riverX(SIZE / 2 - 40), 2.6, SIZE / 2 - 160);
    scene.add(lake);
  }

  function buildTown(scene) {
    // Millbrook: a small town of boxes with warm lit windows, east of the runway.
    const group = new THREE.Group();
    const wallCols = [0xd8c9a8, 0xc4b49a, 0xb9c4c9, 0xd8a878];
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 46; i++) {
      const bx = 300 + rnd() * 420;
      const bz = 480 + rnd() * 420;
      const w = 14 + rnd() * 16;
      const d = 14 + rnd() * 16;
      const h = 10 + rnd() * 22;
      const house = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshLambertMaterial({ color: wallCols[i % wallCols.length] }),
      );
      house.position.set(bx, groundHeight(bx, bz) + h / 2, bz);
      group.add(house);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.75, 6 + rnd() * 4, 4),
        new THREE.MeshLambertMaterial({ color: 0x8a4a3a }),
      );
      roof.position.set(bx, groundHeight(bx, bz) + h + 3, bz);
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
      if (rnd() > 0.4) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), winMat);
        win.position.set(bx, groundHeight(bx, bz) + h * 0.55, bz - d / 2 - 0.1);
        win.rotation.y = Math.PI;
        group.add(win);
      }
    }
    // Church tower with a spire, the town landmark.
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(16, 44, 16),
      new THREE.MeshLambertMaterial({ color: 0xe8e0cc }),
    );
    tower.position.set(430, groundHeight(430, 640) + 22, 640);
    group.add(tower);
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(11, 20, 4),
      new THREE.MeshLambertMaterial({ color: 0x3a5a7a }),
    );
    spire.position.set(430, groundHeight(430, 640) + 54, 640);
    spire.rotation.y = Math.PI / 4;
    group.add(spire);
    scene.add(group);
  }

  function buildMountains(scene) {
    // Snow-capped peaks ringing the valley, plus a few nearer hills.
    const group = new THREE.Group();
    const rock = new THREE.MeshLambertMaterial({ color: 0x7a756a });
    const snow = new THREE.MeshLambertMaterial({ color: 0xf4f7f9 });
    let seed = 31;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + rnd() * 0.3;
      const dist = 2150 + rnd() * 260;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const h = 260 + rnd() * 240;
      const r = 260 + rnd() * 160;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rock);
      peak.position.set(x, h / 2 - 10, z);
      group.add(peak);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.32, 7), snow);
      cap.position.set(x, h - 10 - h * 0.16, z);
      group.add(cap);
    }
    scene.add(group);
  }

  function buildClouds(scene) {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    let seed = 97;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 26; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(rnd() * 3);
      for (let p = 0; p < puffs; p++) {
        const s = 26 + rnd() * 34;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), mat);
        puff.scale.y = 0.45;
        puff.position.set(p * 34 - puffs * 16, rnd() * 8, rnd() * 20 - 10);
        cloud.add(puff);
      }
      cloud.position.set((rnd() - 0.5) * 4200, 380 + rnd() * 260, (rnd() - 0.5) * 4200);
      cloud.userData.drift = 2 + rnd() * 3;
      group.add(cloud);
    }
    group.userData.isClouds = true;
    scene.add(group);
    return group;
  }

  function buildSky(scene) {
    scene.background = new THREE.Color(0x87bfe8);
    scene.fog = new THREE.Fog(0x9fc6e8, 900, 4200);
    const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x5a7a4a, 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff2d8, 1.9);
    sun.position.set(900, 1400, 500);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -500; sun.shadow.camera.right = 500;
    sun.shadow.camera.top = 500; sun.shadow.camera.bottom = -500;
    sun.shadow.camera.far = 4000;
    scene.add(sun);
    // The sun disc itself, so the sky has a light source to look at.
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(60, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }),
    );
    disc.position.set(1500, 1150, -2600);
    disc.lookAt(0, 120, 0);
    scene.add(disc);
  }

  return {
    groundHeight,
    riverX,
    build(scene) {
      buildSky(scene);
      buildGround(scene);
      buildRunway(scene);
      buildRiver(scene);
      buildTown(scene);
      buildMountains(scene);
      return buildClouds(scene);
    },
  };
})();
