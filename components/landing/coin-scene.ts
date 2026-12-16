import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function createCoin() {
  const coin = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ffb923', metalness: 1, roughness: 0.2 });
  const faceGold = new THREE.MeshStandardMaterial({ color: '#b67513', metalness: 1, roughness: 0.76, envMapIntensity: 0.17 });
  const silver = new THREE.MeshStandardMaterial({ color: '#bcb2df', metalness: 1, roughness: 0.23 });

  // Revolve a bevelled cross-section so even the silhouette stays round edge-on.
  const profile = [
    [0, -0.085], [0.945, -0.085], [0.975, -0.078], [0.995, -0.055],
    [1, -0.025], [1, 0.025], [0.995, 0.055], [0.975, 0.078],
    [0.945, 0.085], [0, 0.085],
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
    depth: 0.14, bevelEnabled: true, bevelThickness: 0.004,
    bevelSize: 0.004, bevelSegments: 2, steps: 1,
  });
  reedGeometry.translate(0, 0, -0.07);
  const reeds = new THREE.InstancedMesh(reedGeometry, gold, 136);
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
    field.position.z = 0.087;
    face.add(field);
    for (const [radius, tube, depth] of [[0.946, 0.04, 0.088], [0.86, 0.011, 0.1]]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 20, 192), gold);
      rim.position.z = depth;
      face.add(rim);
    }

    // The gold trend arrow sits behind the silver A, not on the same flat face.
    roundedStroke(face, [
      [-0.34, -0.38, 0.13], [-0.08, -0.04, 0.13],
      [0.13, -0.17, 0.13], [0.43, 0.24, 0.13],
    ], 0.034, gold);
    roundedStroke(face, [[0.25, 0.24, 0.13], [0.43, 0.24, 0.13], [0.45, 0.04, 0.13]], 0.034, gold);
    roundedStroke(face, [[-0.52, -0.68, 0.19], [-0.08, 0.61, 0.19], [0.61, -0.60, 0.19]], 0.067, silver);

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
    star.position.set(0.58, 0.7, 0.14);
    star.rotation.z = 0.15;
    face.add(star);
  }
  return coin;
}

export function mountStudio(host: HTMLDivElement, model: THREE.Group, pose: (x: number, y: number, variant: number) => void) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  camera.position.set(0, 0, 4.1);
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
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -1.5;
  key.shadow.camera.right = key.shadow.camera.top = 1.5;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 12;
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
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();

  return {
    canvas: renderer.domElement,
    resize,
    render(x: number, y: number, variant: number) {
      pose(x, y, variant);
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
    coin.rotation.set(THREE.MathUtils.degToRad(x - 5), THREE.MathUtils.degToRad(y - 12), -0.06);
  });
}
