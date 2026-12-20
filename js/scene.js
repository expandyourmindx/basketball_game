/* =====================================================================
   SCENE (Low-poly twilight carnival booth, flat-shaded, no shadows)
   ===================================================================== */
import * as THREE from "three";
import { CONFIG } from "./config.js";

const canvasEl = document.getElementById("scene-canvas");
let renderer = null;
let scene = null;
let camera = null;
let ballMesh = null;
let rimMesh = null;
let rimMat = null;
let sqMat = null;
let netLines = null;
let netRestPositions = null;
let hoopGlowSprite = null;
const sparkleParticles = [];
const sparkleGeo = new THREE.OctahedronGeometry(0.032, 0);
const bulbMeshes = [];

export const baseBallPos = {
  x: CONFIG.scene.cameraPos.x + CONFIG.scene.ballRestOffset.x,
  y: CONFIG.scene.cameraPos.y + CONFIG.scene.ballRestOffset.y,
  z: CONFIG.scene.cameraPos.z + CONFIG.scene.ballRestOffset.z,
};

export function getSceneRefs() {
  return {
    renderer,
    scene,
    camera,
    ballMesh,
    rimMesh,
    rimMat,
    sqMat,
    netLines,
    netRestPositions,
    hoopGlowSprite,
    sparkleParticles,
    bulbMeshes,
  };
}

function makeFlatMat(color, opts) {
  return new THREE.MeshLambertMaterial(
    Object.assign({ color: color, flatShading: true }, opts || {})
  );
}

function buildNet() {
  const rings = 4;
  const segs = 10;
  const topR = CONFIG.scene.rimRadius * 0.94;
  const botR = CONFIG.scene.rimRadius * 0.56;
  const netHeight = 0.42;
  const verts = [];

  function ringPoint(rIdx, sIdx) {
    const t = rIdx / rings;
    const r = topR + (botR - topR) * t;
    const angle = ((sIdx + (rIdx % 2) * 0.5) / segs) * Math.PI * 2;
    return [
      CONFIG.scene.hoopX + Math.cos(angle) * r,
      CONFIG.scene.hoopY - t * netHeight,
      CONFIG.scene.hoopZ + Math.sin(angle) * r,
    ];
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const p = ringPoint(r, s);
      const pNextA = ringPoint(r + 1, s);
      const pNextB = ringPoint(r + 1, (s + (r % 2 === 0 ? -1 : 1) + segs) % segs);
      verts.push(p[0], p[1], p[2], pNextA[0], pNextA[1], pNextA[2]);
      verts.push(p[0], p[1], p[2], pNextB[0], pNextB[1], pNextB[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(verts);
  geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
  netRestPositions = new Float32Array(verts);

  const mat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
  });
  netLines = new THREE.LineSegments(geo, mat);
  scene.add(netLines);
}

function buildHoopGlowSprite() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.35, "rgba(255, 255, 255, 0.55)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(CONFIG.scene.hoopX, CONFIG.scene.hoopY + 0.08, CONFIG.scene.hoopZ - 0.16);
  sprite.scale.set(0.01, 0.01, 1);
  sprite.visible = false;
  return sprite;
}

export function initScene() {
  const container = document.getElementById("game-container");
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;

  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);

  scene = new THREE.Scene();
  // Twilight carnival sky + subtle atmospheric fog
  scene.background = new THREE.Color(0x1b1538);
  scene.fog = new THREE.Fog(0x1b1538, 12, 28);

  camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 60);
  camera.position.set(
    CONFIG.scene.cameraPos.x,
    CONFIG.scene.cameraPos.y,
    CONFIG.scene.cameraPos.z
  );
  camera.lookAt(CONFIG.scene.hoopX, CONFIG.scene.hoopY - 0.15, CONFIG.scene.hoopZ);

  // Lightweight festive lighting (no shadows)
  const hemiLight = new THREE.HemisphereLight(0xffd2a6, 0x2c1b4d, 0.95);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 0.85);
  keyLight.position.set(3, 8, 5);
  scene.add(keyLight);

  const rimAccentLight = new THREE.PointLight(0xff4da6, 0.75, 14);
  rimAccentLight.position.set(-2.6, 3.8, -2.5);
  scene.add(rimAccentLight);

  const warmAccentLight = new THREE.PointLight(0xffb703, 0.75, 14);
  warmAccentLight.position.set(2.6, 3.8, -2.5);
  scene.add(warmAccentLight);

  // Ground / boardwalk deck
  const floorGeo = new THREE.PlaneGeometry(24, 24);
  const floor = new THREE.Mesh(floorGeo, makeFlatMat(0x3a261e));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  scene.add(floor);

  // Painted carnival lane runner leading to the booth
  const runner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 9.0),
    makeFlatMat(0x8f2d56)
  );
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.01, -1.0);
  scene.add(runner);

  const stripeLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 9.0),
    makeFlatMat(0xffd166)
  );
  stripeLeft.rotation.x = -Math.PI / 2;
  stripeLeft.position.set(-1.18, 0.015, -1.0);
  scene.add(stripeLeft);

  const stripeRight = stripeLeft.clone();
  stripeRight.position.x = 1.18;
  scene.add(stripeRight);

  // Free-throw line mark
  const ftLine = new THREE.Mesh(
    new THREE.PlaneGeometry(2.48, 0.1),
    makeFlatMat(0xfef3c7)
  );
  ftLine.rotation.x = -Math.PI / 2;
  ftLine.position.set(0, 0.02, 0.8);
  scene.add(ftLine);

  // Carnival booth striped back wall
  const boothZ = CONFIG.scene.hoopZ - 1.35;
  const stripeCount = 9;
  const stripeWidth = 0.68;
  const wallHeight = 5.4;
  const startX = -((stripeCount - 1) * stripeWidth) / 2;
  for (let i = 0; i < stripeCount; i++) {
    const isRed = i % 2 === 0;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(stripeWidth, wallHeight, 0.2),
      makeFlatMat(isRed ? 0xc1121f : 0xfff3e0)
    );
    panel.position.set(startX + i * stripeWidth, wallHeight / 2, boothZ);
    scene.add(panel);
  }

  // Booth side pillars
  const pillarGeo = new THREE.BoxGeometry(0.28, 5.4, 0.28);
  const pillarMat = makeFlatMat(0xffb703);
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-3.1, 2.7, boothZ + 0.1);
  scene.add(leftPillar);
  const rightPillar = leftPillar.clone();
  rightPillar.position.x = 3.1;
  scene.add(rightPillar);

  // Slanted striped carnival awning over the booth
  for (let i = 0; i < stripeCount; i++) {
    const isRed = i % 2 === 0;
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(stripeWidth, 0.12, 1.35),
      makeFlatMat(isRed ? 0xe63946 : 0xfff8eb)
    );
    slat.position.set(startX + i * stripeWidth, 5.15, boothZ + 0.65);
    slat.rotation.x = 0.36;
    scene.add(slat);
  }

  // Festive pennant bunting across the booth front
  const pennantColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xa855f7];
  const pennantGeo = new THREE.ConeGeometry(0.18, 0.38, 3);
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const x = -2.8 + t * 5.6;
    const sag = Math.sin(t * Math.PI) * 0.45;
    const flag = new THREE.Mesh(
      pennantGeo,
      makeFlatMat(pennantColors[i % pennantColors.length])
    );
    flag.rotation.z = Math.PI;
    flag.position.set(x, 4.75 - sag, boothZ + 1.25);
    scene.add(flag);
  }

  // Twinkling carnival string lights along booth sides & top
  const bulbGeo = new THREE.OctahedronGeometry(0.085, 0);
  const bulbPalette = [0xffd166, 0xff6b9d, 0x67e8f9, 0xfff3b0];
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = -2.85 + t * 5.7;
    const baseColor = new THREE.Color(bulbPalette[i % bulbPalette.length]);
    const mat = new THREE.MeshBasicMaterial({ color: baseColor.clone() });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.set(x, 4.92, boothZ + 1.32);
    bulb.userData = { baseColor: baseColor, phase: i * 0.55 };
    scene.add(bulb);
    bulbMeshes.push(bulb);
  }

  // Distant low-poly midway tents for depth
  const tentSpecs = [
    { x: -6.8, z: -9.5, r: 2.2, h: 3.8, c: 0x3a86ff },
    { x: 6.8, z: -9.5, r: 2.4, h: 4.1, c: 0xff006e },
    { x: -4.2, z: -12.5, r: 1.9, h: 3.2, c: 0x8338ec },
    { x: 4.4, z: -12.0, r: 1.8, h: 3.0, c: 0xfb5607 },
  ];
  tentSpecs.forEach(function (spec) {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.r * 0.85, spec.r, 1.5, 6),
      makeFlatMat(0x2a1f4a)
    );
    base.position.set(spec.x, 0.75, spec.z);
    scene.add(base);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(spec.r * 1.05, spec.h, 6),
      makeFlatMat(spec.c)
    );
    roof.position.set(spec.x, 1.5 + spec.h / 2, spec.z);
    scene.add(roof);
  });

  // Backboard + shooter's square
  const backboardZ = CONFIG.scene.hoopZ - 0.34;
  const backboard = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.15, 0.08),
    makeFlatMat(0xfff8eb)
  );
  backboard.position.set(CONFIG.scene.hoopX, CONFIG.scene.hoopY + 0.35, backboardZ);
  scene.add(backboard);

  const boardTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 1.25, 0.05),
    makeFlatMat(0xe63946)
  );
  boardTrim.position.set(CONFIG.scene.hoopX, CONFIG.scene.hoopY + 0.35, backboardZ - 0.03);
  scene.add(boardTrim);

  // Shooter's square outline
  sqMat = new THREE.MeshLambertMaterial({
    color: 0xe63946,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const sqW = 0.58;
  const sqH = 0.44;
  const sqY = CONFIG.scene.hoopY + 0.22;
  const sqZ = backboardZ + 0.045;
  const sqTop = new THREE.Mesh(new THREE.PlaneGeometry(sqW, 0.04), sqMat);
  sqTop.position.set(0, sqY + sqH / 2, sqZ);
  const sqBot = sqTop.clone();
  sqBot.position.y = sqY - sqH / 2;
  const sqLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.04, sqH + 0.04), sqMat);
  sqLeft.position.set(-sqW / 2, sqY, sqZ);
  const sqRight = sqLeft.clone();
  sqRight.position.x = sqW / 2;
  scene.add(sqTop, sqBot, sqLeft, sqRight);

  // Rim (low-segment torus)
  rimMat = makeFlatMat(0xff5a1f, {
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  rimMesh = new THREE.Mesh(
    new THREE.TorusGeometry(CONFIG.scene.rimRadius, 0.022, 6, 14),
    rimMat
  );
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.set(CONFIG.scene.hoopX, CONFIG.scene.hoopY, CONFIG.scene.hoopZ);
  scene.add(rimMesh);

  // Additive radial glow sprite behind the hoop (procedural canvas texture)
  hoopGlowSprite = buildHoopGlowSprite();
  scene.add(hoopGlowSprite);

  // Pre-allocate low-poly sparkle particles for Bonus Swish
  for (let i = 0; i < CONFIG.fx.bonusSwish.sparkleCount; i++) {
    const pMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? CONFIG.fx.bonusSwish.goldColor : CONFIG.fx.bonusSwish.color,
      transparent: true,
      opacity: 0,
    });
    const pMesh = new THREE.Mesh(sparkleGeo, pMat);
    pMesh.visible = false;
    scene.add(pMesh);
    sparkleParticles.push({
      mesh: pMesh,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 0,
      rotSpeed: 0,
    });
  }

  // Low-poly diamond-grid net (line segments ready to jiggle)
  buildNet();

  // Low-detail orange icosahedron basketball (flat shaded)
  const ballGeo = new THREE.IcosahedronGeometry(CONFIG.scene.ballRadius, 1);
  const ballMat = makeFlatMat(0xf97316);
  ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.position.set(baseBallPos.x, baseBallPos.y, baseBallPos.z);

  // Subtle dark seam wireframe for readable spin
  const seamEdges = new THREE.EdgesGeometry(ballGeo, 18);
  const seamLine = new THREE.LineSegments(
    seamEdges,
    new THREE.LineBasicMaterial({ color: 0x3b1d0a, transparent: true, opacity: 0.45 })
  );
  ballMesh.add(seamLine);
  scene.add(ballMesh);
}

export function handleResize() {
  const container = document.getElementById("game-container");
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  if (camera && renderer) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
  }
}

export function renderScene() {
  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}

export function updateBulbTwinkle(elapsedSimTime) {
  for (let i = 0; i < bulbMeshes.length; i++) {
    const bulb = bulbMeshes[i];
    const pulse = 0.72 + 0.28 * Math.sin(elapsedSimTime * 4.0 + bulb.userData.phase);
    bulb.material.color.copy(bulb.userData.baseColor).multiplyScalar(pulse);
  }
}

export function updateIdleBall(elapsedSimTime, dt) {
  if (!ballMesh) return;
  ballMesh.position.y = baseBallPos.y + Math.sin(elapsedSimTime * 2.2) * 0.018;
  ballMesh.rotation.y += dt * 0.25;
}
