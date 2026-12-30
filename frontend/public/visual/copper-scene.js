import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2;
const TURN_SECONDS = 24;

const ART_WIDTH = 1150;
const ART_HEIGHT = 1137;
const ART_SCALE = 3.25 / ART_WIDTH;

// Outlines sampled from the alpha channel of wealthwise-copper-card.webp.
const outlines = [
  [
    [70, 777], [52, 758], [35, 729], [24, 700], [14, 660], [7, 603],
    [7, 554], [17, 477], [45, 388], [90, 300], [117, 260], [151, 218],
    [224, 148], [302, 94], [351, 68], [399, 47], [447, 31], [489, 21],
    [569, 11], [620, 11], [664, 15], [747, 35], [790, 53], [830, 76],
    [857, 97], [879, 119], [888, 141], [892, 162], [841, 233], [835, 233],
    [808, 217], [775, 203], [721, 189], [685, 185], [637, 185], [569, 193],
    [488, 213], [400, 247], [311, 297], [255, 338], [207, 383], [181, 414],
    [150, 460], [127, 507], [111, 564], [107, 604], [108, 636], [118, 688],
    [140, 741], [136, 746], [109, 760],
  ],
  [
    [520, 1133], [442, 1126], [358, 1108], [303, 1087], [238, 1049], [197, 1016],
    [162, 981], [119, 927], [91, 882], [78, 855], [69, 831], [70, 815],
    [78, 807], [119, 784], [149, 770], [163, 768], [192, 807], [241, 858],
    [271, 884], [309, 910], [359, 936], [403, 952], [430, 959], [489, 967],
    [575, 964], [656, 946], [736, 915], [811, 872], [875, 822], [931, 763],
    [963, 715], [980, 677], [988, 649], [994, 604], [993, 554], [986, 505],
    [972, 451], [954, 404], [929, 356], [912, 329], [872, 279], [875, 268],
    [916, 199], [976, 196], [982, 199], [1017, 237], [1070, 316], [1105, 390],
    [1131, 474], [1144, 565], [1143, 648], [1128, 733], [1102, 805], [1060, 879],
    [1001, 950], [940, 1004], [860, 1056], [763, 1099], [691, 1119], [609, 1131],
  ],
  [
    [370, 875], [348, 868], [333, 852], [247, 673], [171, 501], [171, 478],
    [180, 460], [193, 445], [210, 435], [458, 348], [770, 243], [785, 242],
    [797, 247], [810, 261], [975, 594], [979, 615], [973, 631], [957, 647],
    [941, 654], [438, 853], [388, 872],
  ],
];

function texturedExtrusion(outline, depth, bevel) {
  const shape = new THREE.Shape();
  const x = pixel => (pixel - ART_WIDTH / 2) * ART_SCALE;
  const y = pixel => (ART_HEIGHT / 2 - pixel) * ART_SCALE;
  const [[startX, startY], ...points] = outline;
  shape.moveTo(x(startX), y(startY));
  for (const [px, py] of points) shape.lineTo(x(px), y(py));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 3, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  const coordinates = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (const group of geometry.groups) {
    if (group.materialIndex !== 0) continue;
    for (let i = group.start; i < group.start + group.count; i++) {
      uv.setXY(i, .5 + coordinates.getX(i) / (ART_WIDTH * ART_SCALE),
        .5 + coordinates.getY(i) / (ART_HEIGHT * ART_SCALE));
    }
  }
  return geometry;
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

export async function mountCopperScene(canvas) {
  const texture = await new THREE.TextureLoader().loadAsync('/visual/wealthwise-copper-card.webp');
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    texture.dispose();
    return null;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, .1, 30);
  camera.position.z = 6.3;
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

  const pivot = new THREE.Group();
  scene.add(pivot);
  const photo = new THREE.MeshBasicMaterial({
    map: texture, toneMapped: false, alphaTest: .12,
  });
  const copper = new THREE.MeshPhysicalMaterial({
    color: '#a86144', metalness: .80, roughness: .33,
    clearcoat: .28, clearcoatRoughness: .30,
  });
  const cardEdge = new THREE.MeshPhysicalMaterial({
    color: '#5b2b30', metalness: .50, roughness: .34,
  });
  for (const outline of outlines.slice(0, 2)) {
    pivot.add(new THREE.Mesh(texturedExtrusion(outline, .16, .009), [photo, copper]));
  }
  pivot.add(new THREE.Mesh(texturedExtrusion(outlines[2], .073, .007), [photo, cardEdge]));

  let frame = 0, time = 0, previous = 0;
  let visible = true, disposed = false;
  function draw() {
    pivot.rotation.x = .025 + (time / TURN_SECONDS) * TAU;
    pivot.rotation.y = -.035 + .10 * Math.sin(time * TAU / TURN_SECONDS);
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
    pivot.traverse(object => {
      if (!object.isMesh) return;
      geometries.add(object.geometry);
      for (const material of object.material) { materials.add(material); if (material.map) maps.add(material.map); }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const map of maps) map.dispose();
    environment.dispose();
    renderer.dispose();
  };
}
