import * as THREE from "three";

export interface IndustrialMaterials {
  chrome: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  amberAccent: THREE.MeshStandardMaterial;
}

export function createIndustrialMaterials(): IndustrialMaterials {
  return {
    chrome: new THREE.MeshStandardMaterial({
      color: 0x7a869a, // Dark brushed silver
      metalness: 0.94,
      roughness: 0.2,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x263040, // Deep gunmetal steel
      metalness: 0.88,
      roughness: 0.34,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0x556275, // Dark titanium silver for nut & cage
      metalness: 0.92,
      roughness: 0.22,
    }),
    amberAccent: new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      metalness: 0.7,
      roughness: 0.25,
      emissive: 0x0891b2,
      emissiveIntensity: 0.28,
    }),
  };
}

/**
 * Builds a realistic 6205-style Deep Groove Ball Bearing with outer race,
 * inner race, brass retainer cage, and 10 chrome steel balls.
 */
export function createBallBearing(mats: IndustrialMaterials) {
  const root = new THREE.Group();
  const cageAndBalls = new THREE.Group();

  // Outer race profile (LatheGeometry around Y axis)
  const outerPoints = [
    new THREE.Vector2(1.55, -0.45),
    new THREE.Vector2(1.95, -0.45),
    new THREE.Vector2(2.0, -0.4),
    new THREE.Vector2(2.0, 0.4),
    new THREE.Vector2(1.95, 0.45),
    new THREE.Vector2(1.55, 0.45),
    new THREE.Vector2(1.55, 0.26),
    new THREE.Vector2(1.66, 0.15),
    new THREE.Vector2(1.66, -0.15),
    new THREE.Vector2(1.55, -0.26),
    new THREE.Vector2(1.55, -0.45),
  ];
  const outerGeo = new THREE.LatheGeometry(outerPoints, 64);
  const outerMesh = new THREE.Mesh(outerGeo, mats.chrome);
  root.add(outerMesh);

  // Inner race profile
  const innerPoints = [
    new THREE.Vector2(0.75, -0.45),
    new THREE.Vector2(1.12, -0.45),
    new THREE.Vector2(1.12, -0.26),
    new THREE.Vector2(1.01, -0.15),
    new THREE.Vector2(1.01, 0.15),
    new THREE.Vector2(1.12, 0.26),
    new THREE.Vector2(1.12, 0.45),
    new THREE.Vector2(0.75, 0.45),
    new THREE.Vector2(0.72, 0.4),
    new THREE.Vector2(0.72, -0.4),
    new THREE.Vector2(0.75, -0.45),
  ];
  const innerGeo = new THREE.LatheGeometry(innerPoints, 64);
  const innerMesh = new THREE.Mesh(innerGeo, mats.chrome);
  root.add(innerMesh);

  // Dust seal rings (dark steel)
  const sealGeo = new THREE.RingGeometry(1.13, 1.54, 48);
  const sealTop = new THREE.Mesh(sealGeo, mats.darkSteel);
  sealTop.rotation.x = -Math.PI / 2;
  sealTop.position.y = 0.28;
  // Leave top open on one side or make it semi-transparent/recessed so balls are visible!
  // Instead, use a thin brass cage ring so the 10 chrome balls shine clearly!
  const cageGeo = new THREE.TorusGeometry(1.335, 0.065, 16, 48);
  const cageTop = new THREE.Mesh(cageGeo, mats.brass);
  cageTop.rotation.x = Math.PI / 2;
  cageTop.position.y = 0.14;
  cageAndBalls.add(cageTop);

  const cageBottom = new THREE.Mesh(cageGeo, mats.brass);
  cageBottom.rotation.x = Math.PI / 2;
  cageBottom.position.y = -0.14;
  cageAndBalls.add(cageBottom);

  const ballGeo = new THREE.SphereGeometry(0.28, 28, 28);
  const numBalls = 10;
  for (let i = 0; i < numBalls; i++) {
    const angle = (i / numBalls) * Math.PI * 2;
    const ball = new THREE.Mesh(ballGeo, mats.chrome);
    ball.position.set(Math.cos(angle) * 1.335, 0, Math.sin(angle) * 1.335);
    cageAndBalls.add(ball);
  }

  // Add subtle inner bore chamfer accent
  const boreRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.025, 12, 48),
    mats.amberAccent
  );
  boreRing.rotation.x = Math.PI / 2;
  boreRing.position.y = 0.43;
  root.add(boreRing);

  root.add(cageAndBalls);
  root.rotation.x = Math.PI * 0.32;

  return { root, cageAndBalls, innerMesh };
}

/**
 * Builds a 3D Hex Bolt + Threaded Shaft + Rotating/Tightening Hex Nut.
 */
export function createNutAndBolt(mats: IndustrialMaterials) {
  const root = new THREE.Group();

  // Bolt hex head
  const headGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.55, 6);
  const head = new THREE.Mesh(headGeo, mats.chrome);
  head.position.y = 1.65;
  root.add(head);

  // Bolt washer flange
  const washerGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.1, 32);
  const washer = new THREE.Mesh(washerGeo, mats.darkSteel);
  washer.position.y = 1.33;
  root.add(washer);

  // Bolt shaft
  const shaftGeo = new THREE.CylinderGeometry(0.48, 0.48, 3.0, 32);
  const shaft = new THREE.Mesh(shaftGeo, mats.darkSteel);
  shaft.position.y = -0.15;
  root.add(shaft);

  // Thread rings along shaft
  const threadGeo = new THREE.TorusGeometry(0.49, 0.045, 10, 32);
  for (let i = 0; i < 16; i++) {
    const ring = new THREE.Mesh(threadGeo, mats.chrome);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = i * 0.15;
    ring.position.y = -1.45 + i * 0.16;
    root.add(ring);
  }

  // Tightening Hex Nut (extruded hex with center hole)
  const nutGroup = new THREE.Group();
  const hexShape = new THREE.Shape();
  const r = 0.88;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) hexShape.moveTo(x, y);
    else hexShape.lineTo(x, y);
  }
  hexShape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.51, 0, Math.PI * 2, true);
  hexShape.holes.push(hole);

  const nutGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  nutGeo.center();
  const nutMesh = new THREE.Mesh(nutGeo, mats.brass);
  nutMesh.rotation.x = Math.PI / 2;
  nutGroup.add(nutMesh);

  nutGroup.position.y = -1.1;
  root.add(nutGroup);

  root.rotation.z = -0.3;
  root.rotation.x = 0.25;

  return { root, nutGroup };
}

/**
 * Builds a 3D 16-tooth Spur Gear.
 */
export function createSpurGear(mats: IndustrialMaterials) {
  const root = new THREE.Group();
  const teeth = 16;
  const outerR = 1.85;
  const rootR = 1.48;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const baseAngle = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;

    const a1 = baseAngle;
    const a2 = baseAngle + step * 0.18;
    const a3 = baseAngle + step * 0.36;
    const a4 = baseAngle + step * 0.56;
    const a5 = baseAngle + step * 0.74;

    if (i === 0) shape.moveTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    else shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);

    shape.lineTo(Math.cos(a2) * rootR, Math.sin(a2) * rootR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * outerR, Math.sin(a4) * outerR);
    shape.lineTo(Math.cos(a5) * rootR, Math.sin(a5) * rootR);
  }
  shape.closePath();

  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.52, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  const gearGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  gearGeo.center();
  const gearMesh = new THREE.Mesh(gearGeo, mats.chrome);
  root.add(gearMesh);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 0.6, 32),
    mats.darkSteel
  );
  hub.rotation.x = Math.PI / 2;
  root.add(hub);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.64, 0.035, 12, 32),
    mats.amberAccent
  );
  collar.position.z = 0.28;
  root.add(collar);

  return { root };
}

/**
 * Builds a 3D Chrome Open-End Wrench (Spanner) oriented to grip a hex nut at the origin.
 */
export function createWrench(mats: IndustrialMaterials) {
  const root = new THREE.Group();

  // Wrench jaw head (C-shaped open-end spanner)
  const jawShape = new THREE.Shape();
  jawShape.absarc(0, 0, 1.32, 0.42, Math.PI * 2 - 0.42, false);
  jawShape.lineTo(0.76, -0.45);
  jawShape.lineTo(0.25, -0.45);
  jawShape.absarc(0, 0, 0.82, -0.52, 0.52, true);
  jawShape.lineTo(0.76, 0.45);
  jawShape.closePath();

  const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  jawGeo.center();
  const jawMesh = new THREE.Mesh(jawGeo, mats.chrome);
  jawMesh.rotation.x = Math.PI / 2;
  jawMesh.position.x = 0.2;
  root.add(jawMesh);

  // Tapered wrench handle extending along -X
  const handleShape = new THREE.Shape();
  handleShape.moveTo(-0.85, -0.32);
  handleShape.lineTo(-3.9, -0.44);
  handleShape.absarc(-4.1, 0, 0.44, -Math.PI / 2, Math.PI / 2, true);
  handleShape.lineTo(-0.85, 0.32);
  handleShape.closePath();

  const handleGeo = new THREE.ExtrudeGeometry(handleShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  handleGeo.center();
  const handleMesh = new THREE.Mesh(handleGeo, mats.chrome);
  handleMesh.rotation.x = Math.PI / 2;
  handleMesh.position.x = -2.45;
  root.add(handleMesh);

  // Recessed dark steel grip strip on handle
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.24, 0.34),
    mats.darkSteel
  );
  grip.position.set(-2.55, 0, 0);
  root.add(grip);

  return { root };
}

/**
 * Builds a 3D Industrial Diesel Generator with skid base, engine block,
 * spinning flywheel, control panel, and vertical exhaust chimney.
 */
export function createGenerator(mats: IndustrialMaterials) {
  const root = new THREE.Group();

  // Heavy skid base frame + 4 anti-vibration rubber feet
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.24, 1.8),
    mats.darkSteel
  );
  base.position.y = -0.95;
  root.add(base);

  const footGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.14, 16);
  for (const [fx, fz] of [
    [-1.3, -0.7],
    [1.3, -0.7],
    [-1.3, 0.7],
    [1.3, 0.7],
  ]) {
    const foot = new THREE.Mesh(footGeo, mats.darkSteel);
    foot.position.set(fx, -1.12, fz);
    root.add(foot);
  }

  // Main brushed silver generator housing + alternator cylinder
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.32, 1.42),
    mats.chrome
  );
  body.position.set(0.15, -0.15, 0);
  root.add(body);

  const alternator = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.85, 28),
    mats.darkSteel
  );
  alternator.rotation.z = Math.PI / 2;
  alternator.position.set(-1.1, -0.18, 0);
  root.add(alternator);

  // Top canopy cap
  const topCap = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.16, 1.55),
    mats.darkSteel
  );
  topCap.position.y = 0.58;
  root.add(topCap);

  // Side cooling louvers (4 dark steel slats)
  for (let i = 0; i < 4; i++) {
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.1, 1.5),
      mats.darkSteel
    );
    louver.position.set(-0.45, -0.45 + i * 0.22, 0);
    root.add(louver);
  }

  // Control panel + glowing power indicator on right side
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.75, 1.48),
    mats.darkSteel
  );
  panel.position.set(0.75, -0.08, 0);
  root.add(panel);

  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 16, 16),
    mats.amberAccent
  );
  led.position.set(0.75, 0.15, 0.76);
  root.add(led);

  // Spinning front flywheel / cooling fan
  const flywheel = new THREE.Group();
  const wheelRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 0.16, 24),
    mats.brass
  );
  wheelRing.rotation.z = Math.PI / 2;
  flywheel.add(wheelRing);

  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.78, 0.08),
      mats.darkSteel
    );
    blade.rotation.x = (i / 4) * Math.PI;
    flywheel.add(blade);
  }
  flywheel.position.set(-1.55, -0.18, 0);
  root.add(flywheel);

  // Vertical exhaust chimney pipe
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 1.05, 20),
    mats.chrome
  );
  pipe.position.set(-0.75, 1.15, -0.25);
  root.add(pipe);

  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.38, 20),
    mats.darkSteel
  );
  muffler.position.set(-0.75, 0.88, -0.25);
  root.add(muffler);

  return {
    root,
    flywheel,
    exhaustTip: new THREE.Vector3(-0.75, 1.72, -0.25),
  };
}
