import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2;
const TURN_SECONDS = 24;

function roundedRect(width, height, radius) {
  const left = -width / 2, bottom = -height / 2;
  const right = left + width, top = bottom + height;
  const shape = new THREE.Shape();
  shape.moveTo(left + radius, bottom);
  shape.lineTo(right - radius, bottom);
  shape.quadraticCurveTo(right, bottom, right, bottom + radius);
  shape.lineTo(right, top - radius);
  shape.quadraticCurveTo(right, top, right - radius, top);
  shape.lineTo(left + radius, top);
  shape.quadraticCurveTo(left, top, left, top - radius);
  shape.lineTo(left, bottom + radius);
  shape.quadraticCurveTo(left, bottom, left + radius, bottom);
  return shape;
}

function centeredExtrusion(shape, depth, bevel, curveSegments = 20) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 4, curveSegments, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function copperSegment(start, end) {
  const inner = 1.32, outer = 1.55;
  const arc = new THREE.Shape();
  arc.moveTo(Math.cos(start) * outer, Math.sin(start) * outer);
  arc.absarc(0, 0, outer, start, end, false);
  arc.lineTo(Math.cos(end) * inner, Math.sin(end) * inner);
  arc.absarc(0, 0, inner, end, start, true);
  arc.closePath();
  return centeredExtrusion(arc, .24, .033, 64);
}

function studioEnvironment(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const base = ctx.createLinearGradient(0, 0, 0, canvas.height);
  base.addColorStop(0, '#514753');
  base.addColorStop(.5, '#28252d');
  base.addColorStop(1, '#130e18');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const [x, y, w, h, color] of [
    [30, 35, 108, 160, '#fff0df'],
    [210, 5, 220, 70, '#c9d2ee'],
    [518, 58, 74, 140, '#ffe1c3'],
    [625, 110, 38, 180, '#fa957d'],
    [140, 256, 310, 40, '#ce9e8d'],
  ]) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(texture);
  texture.dispose();
  pmrem.dispose();
  return environment;
}

function makeMark() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.font = '600 94px system-ui, sans-serif';
  ctx.fillStyle = '#e4ab80';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('₹', 64, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function mountCopperScene(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, .1, 30);
  camera.position.z = 6.55;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.23;
  const environment = studioEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.4;

  const key = new THREE.DirectionalLight('#ffdbc7', 3.0);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#ffd3ac', 2.1);
  fill.position.set(3, -1, -4);
  scene.add(fill, new THREE.AmbientLight('#d1b2bb', .85));

  // Both pieces share this pivot. The card's corners fit inside the inner radius.
  const pivot = new THREE.Group();
  const assembly = new THREE.Group();
  assembly.rotation.z = .31;
  pivot.add(assembly);
  scene.add(pivot);
  const copper = new THREE.MeshPhysicalMaterial({
    color: '#e49a72', metalness: .91, roughness: .24,
    clearcoat: .32, clearcoatRoughness: .26, envMapIntensity: 1.22,
  });
  for (const start of [-.83, Math.PI - .83]) {
    assembly.add(new THREE.Mesh(copperSegment(start, start + Math.PI - .13), copper));
  }

  const card = new THREE.Mesh(
    centeredExtrusion(roundedRect(2.02, 1.28, .095), .086, .024),
    new THREE.MeshPhysicalMaterial({
      color: '#3c1d2b', metalness: .56, roughness: .36,
      clearcoat: .29, clearcoatRoughness: .31,
    })
  );
  assembly.add(card);
  const edge = new THREE.Mesh(
    centeredExtrusion(roundedRect(2.035, 1.295, .095), .025, .012),
    copper
  );
  assembly.add(edge);

  const chip = new THREE.Group();
  chip.position.set(-.62, .05, .073);
  const chipGold = new THREE.MeshPhysicalMaterial({ color: '#f1bc79', metalness: .7, roughness: .3 });
  const chipBase = new THREE.Mesh(centeredExtrusion(roundedRect(.34,.29,.03), .014, .008), chipGold);
  chip.add(chipBase);
  const etched = new THREE.MeshBasicMaterial({ color: '#713e33' });
  function seam(x, y, width, height) {
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(width, height), etched);
    mark.position.set(x, y, .015);
    chip.add(mark);
  }
  for (const y of [-.073, .073]) seam(0, y, .31, .011);
  for (const x of [-.07, .07]) seam(x, 0, .011, .27);
  assembly.add(chip);

  const currency = new THREE.Mesh(
    new THREE.PlaneGeometry(.29,.29),
    new THREE.MeshBasicMaterial({ map: makeMark(), transparent: true })
  );
  currency.position.set(.63, -.24, .071);
  assembly.add(currency);

  const stripe = new THREE.Mesh(
    centeredExtrusion(roundedRect(1.94,.22,.031), .004, .003),
    new THREE.MeshStandardMaterial({ color: '#170e16', metalness: .15, roughness: .48 })
  );
  stripe.position.set(0,.35,-.07);
  assembly.add(stripe);
  const strip = new THREE.Mesh(
    centeredExtrusion(roundedRect(1.18,.11,.015), .004,.003),
    new THREE.MeshStandardMaterial({ color: '#bc8777', metalness: .44, roughness: .54 })
  );
  strip.position.set(.25,.04,-.071);
  assembly.add(strip);

  let frame = 0, time = 0, previous = 0;
  let visible = true, disposed = false;
  function draw() {
    pivot.rotation.x = .13 + (time / TURN_SECONDS) * TAU;
    pivot.rotation.y = -.27 + .16 * Math.sin(time * TAU / TURN_SECONDS);
    renderer.render(scene, camera);
  }
  function resize() {
    const size = canvas.getBoundingClientRect();
    if (!size.width || !size.height) return;
    renderer.setSize(size.width, size.height, false);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    draw();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  }
  function tick(now) {
    if (disposed || !visible || document.hidden) { stop(); return; }
    if (previous) time = (time + Math.min((now - previous) / 1000, .05)) % TURN_SECONDS;
    previous = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (!visible || document.hidden) stop();
    else if (!frame && !disposed) frame = requestAnimationFrame(tick);
  }
  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  const sizes = new ResizeObserver(resize);
  document.addEventListener('visibilitychange', sync);
  intersection.observe(canvas);
  sizes.observe(canvas);
  resize();
  sync();

  return () => {
    disposed = true;
    stop();
    sizes.disconnect();
    intersection.disconnect();
    document.removeEventListener('visibilitychange', sync);
    const geometries = new Set(), materials = new Set(), maps = new Set();
    assembly.traverse(object => {
      if (!object.isMesh) return;
      geometries.add(object.geometry);
      materials.add(object.material);
      if (object.material.map) maps.add(object.material.map);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const map of maps) map.dispose();
    environment.dispose();
    renderer.dispose();
  };
}
