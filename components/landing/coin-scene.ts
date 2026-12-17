import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function createCoin() {
  const coin = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ec9414', metalness: 1, roughness: 0.27 });
  const faceGold = new THREE.MeshStandardMaterial({ color: '#c9750a', metalness: 0.85, roughness: 0.5, envMapIntensity: 0.32 });
  const silver = new THREE.MeshStandardMaterial({ color: '#bcb2df', metalness: 1, roughness: 0.23 });

  // Revolve a bevelled cross-section so even the silhouette stays round edge-on.
  const profile = [
    [0, -0.11], [0.945, -0.11], [0.975, -0.102], [0.995, -0.075],
    [1, -0.035], [1, 0.035], [0.995, 0.075], [0.975, 0.102],
    [0.945, 0.11], [0, 0.11],
  ].map(([radius, depth]) => new THREE.Vector2(radius, depth));
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 192), gold);
  body.rotation.x = Math.PI / 2;
  coin.add(body);

  const reedShape = new THREE.Shape();
  reedShape.moveTo(-0.011, -0.009);
  reedShape.lineTo(0.011, -0.009);
  reedShape.lineTo(0.011, 0.009);
  reedShape.lineTo(-0.011, 0.009);
  reedShape.closePath();
  const reedGeometry = new THREE.ExtrudeGeometry(reedShape, {
    depth: 0.19, bevelEnabled: true, bevelThickness: 0.004,
    bevelSize: 0.004, bevelSegments: 2, steps: 1,
  });
  reedGeometry.translate(0, 0, -0.095);
  const reeds = new THREE.InstancedMesh(reedGeometry, gold, 156);
  const placement = new THREE.Object3D();
  for (let i = 0; i < reeds.count; i++) {
    const angle = i * Math.PI * 2 / reeds.count;
    placement.position.set(Math.cos(angle), Math.sin(angle), 0);
    placement.rotation.z = angle - Math.PI / 2;
    placement.updateMatrix();
    reeds.setMatrixAt(i, placement.matrix);
  }
  coin.add(reeds);

  function roundedStroke(parent: THREE.Group, points: number[][], radius: number, material: THREE.Material) {
    const vertices = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const joint = new THREE.SphereGeometry(radius, 24, 16);
    for (const point of vertices) {
      const mesh = new THREE.Mesh(joint, material);
      mesh.position.copy(point);
      parent.add(mesh);
    }
    for (let i = 1; i < vertices.length; i++) {
      const from = vertices[i - 1];
      const to = vertices[i];
      const direction = to.clone().sub(from);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 32), material);
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      parent.add(mesh);
    }
  }

  for (const back of [false, true]) {
    const face = new THREE.Group();
    if (back) face.rotation.y = Math.PI;
    coin.add(face);

    const field = new THREE.Mesh(new THREE.CircleGeometry(0.935, 192), faceGold);
    field.position.z = 0.112;
    face.add(field);
    for (const [radius, tube, depth] of [[0.925, 0.066, 0.112], [0.8, 0.013, 0.122]]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 20, 192), gold);
      rim.position.z = depth;
      face.add(rim);
    }

    // The gold trend arrow sits behind the silver A, not on the same flat face.
    roundedStroke(face, [
      [-0.34, -0.38, 0.155], [-0.08, -0.04, 0.13],
      [0.13, -0.17, 0.155], [0.43, 0.24, 0.13],
    ], 0.034, gold);
    roundedStroke(face, [[0.25, 0.24, 0.155], [0.43, 0.24, 0.155], [0.45, 0.04, 0.155]], 0.034, gold);
    roundedStroke(face, [[-0.52, -0.68, 0.215], [-0.08, 0.61, 0.215], [0.61, -0.60, 0.215]], 0.067, silver);

    const starShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI / 2 + i * Math.PI / 4;
      const radius = i % 2 === 0 ? 0.185 : 0.071;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, {
      depth: 0.038, bevelEnabled: true, bevelThickness: 0.012,
      bevelSize: 0.009, bevelSegments: 3, steps: 1,
    }), [faceGold, gold]);
    star.position.set(0.6, 0.66, 0.17);
    star.rotation.z = 0.15;
    face.add(star);
  }
  return coin;
}

export type StudioOptions = { fov?: number; distance?: number; shadowExtent?: number; orthographicHeight?: number };

export function mountStudio(
  host: Pick<HTMLDivElement, 'clientWidth' | 'clientHeight' | 'appendChild' | 'currentCSSZoom'>,
  model: THREE.Group,
  pose: (x: number, y: number, variant: number, extra: number[]) => void,
  { fov = 32, distance = 4.1, shadowExtent = 1.5, orthographicHeight }: StudioOptions = {},
) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = orthographicHeight
    ? new THREE.OrthographicCamera(-1, 1, orthographicHeight / 2, -orthographicHeight / 2, 0.1, distance * 4)
    : new THREE.PerspectiveCamera(fov, 1, 0.1, distance * 4);
  camera.position.set(0, 0, distance);
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.05;
  room.dispose();
  pmrem.dispose();

  const key = new THREE.DirectionalLight('#fff3d6', 2);
  key.position.set(-3, 4, 5);
  key.castShadow = true;
  key.position.multiplyScalar(Math.max(1, shadowExtent / 1.5));
  key.shadow.mapSize.set(shadowExtent > 1.5 ? 2048 : 1024, shadowExtent > 1.5 ? 2048 : 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -shadowExtent;
  key.shadow.camera.right = key.shadow.camera.top = shadowExtent;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 12 * Math.max(1, shadowExtent / 1.5);
  key.shadow.normalBias = 0.008;
  key.shadow.bias = -0.0001;
  scene.add(key);
  const rimLight = new THREE.DirectionalLight('#e6dcff', 2);
  rimLight.position.set(3, 1, -3);
  scene.add(rimLight);

  model.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  scene.add(model);
  const resize = () => {
    // Layout dimensions exclude ancestor transforms, avoiding double downscaling.
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    const density = Math.min(3, Math.max(2, window.devicePixelRatio));
    // Keep supersampling when the hero artwork is enlarged with CSS zoom.
    renderer.setPixelRatio(density * Math.max(1, host.currentCSSZoom ?? 1));
    renderer.setSize(width, height, false);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = width / height;
    } else {
      camera.right = camera.top * width / height;
      camera.left = -camera.right;
    }
    camera.updateProjectionMatrix();
  };
  resize();

  return {
    canvas: renderer.domElement,
    resize,
    render(x: number, y: number, variant: number, extra: number[] = []) {
      pose(x, y, variant, extra);
      renderer.render(scene, camera);
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          geometries.add(object.geometry);
          const items = Array.isArray(object.material) ? object.material : [object.material];
          items.forEach((material) => materials.add(material));
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      key.shadow.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export function mountCoin(host: HTMLDivElement) {
  const coin = createCoin();
  return mountStudio(host, coin, (x, y) => {
    coin.rotation.set(THREE.MathUtils.degToRad(x - 7), THREE.MathUtils.degToRad(y - 26), -0.07);
  });
}
