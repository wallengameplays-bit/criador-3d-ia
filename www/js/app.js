window.addEventListener('DOMContentLoaded', function () {
  let currentModel = null;
  let wireframeOn = false;
  let partsOpen = false;
  let animPivots = [];
  const originalColors = new Map();

  const canvas = document.getElementById('canvas3d');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 100);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputEncoding = THREE.sRGBEncoding;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 1.35));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
  dirLight.position.set(4, 8, 5);
  scene.add(dirLight);
  scene.add(new THREE.GridHelper(6, 12, 0x334155, 0x1e293b));

  function resizeViewer() {
    const rect = canvas.parentElement.getBoundingClientRect();
    camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height);
  }
  window.addEventListener('resize', resizeViewer);
  resizeViewer();

  let dragging = false, lastX = 0, rotY = 0.55, camDist = 2.8;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.014;
    lastX = e.clientX;
  });

  function animate() {
    requestAnimationFrame(animate);
    camera.position.set(Math.sin(rotY) * camDist, camDist * 0.48, Math.cos(rotY) * camDist);
    camera.lookAt(0, 0.4, 0);

    animPivots.forEach((p) => {
      const target = partsOpen ? p.openAngle : 0;
      p.pivot.rotation[p.axis] += (target - p.pivot.rotation[p.axis]) * 0.14;
    });

    renderer.render(scene, camera);
  }
  animate();

  function updateGameCode(fileName) {
    const cleanName = (fileName || 'chevette_tubarao.glb').trim();
    document.getElementById('code-output').value =
      `// Carregar no Vivendo e Conquistando com portas e capô articulados\n` +
      `const loader = new THREE.GLTFLoader();\n` +
      `loader.load('models/${cleanName}', (gltf) => {\n` +
      `  const veiculo = gltf.scene;\n` +
      `  scene.add(veiculo);\n` +
      `  // Partes articuladas salvas no .GLB:\n` +
      `  const capo = veiculo.getObjectByName('Pivo_Capo');\n` +
      `  const portaEsq = veiculo.getObjectByName('Pivo_PortaEsq');\n` +
      `  const portaDir = veiculo.getObjectByName('Pivo_PortaDir');\n` +
      `  const portaMalas = veiculo.getObjectByName('Pivo_PortaMalas');\n` +
      `  // Exemplo para abrir: if (capo) capo.rotation.x = -0.75;\n` +
      `});`;
  }
  updateGameCode('chevette_tubarao.glb');

  function registerExistingNamedParts(root) {
    animPivots = [];
    root.traverse((obj) => {
      const n = (obj.name || '').toLowerCase();
      if (n.includes('capo') || n.includes('hood')) {
        animPivots.push({ pivot: obj, axis: 'x', openAngle: -0.75, label: 'Capô' });
      } else if (n.includes('mala') || n.includes('trunk')) {
        animPivots.push({ pivot: obj, axis: 'x', openAngle: 0.8, label: 'Porta-Malas' });
      } else if (n.includes('portaesq') || n.includes('door_l') || n.includes('porta_casa')) {
        animPivots.push({ pivot: obj, axis: 'y', openAngle: 1.05, label: 'Porta Esq' });
      } else if (n.includes('portadir') || n.includes('door_r')) {
        animPivots.push({ pivot: obj, axis: 'y', openAngle: -1.05, label: 'Porta Dir' });
      }
    });
  }
    // Fatiador Automático: recorta triângulos por região (Capô, Portas, Porta-Malas, Vidros) e cria pivôs
  function sliceMeshIntoHingedParts(preset) {
    if (!currentModel) return;
    currentModel.updateMatrixWorld(true);

    const worldBox = new THREE.Box3().setFromObject(currentModel);
    const size = worldBox.getSize(new THREE.Vector3());
    const min = worldBox.min;
    const max = worldBox.max;
    const cx = (min.x + max.x) / 2;

    const buckets = {
      body: { pos: [], norm: [], uv: [], mat: null },
      hood: { pos: [], norm: [], uv: [], mat: null },
      trunk: { pos: [], norm: [], uv: [], mat: null },
      doorL: { pos: [], norm: [], uv: [], mat: null },
      doorR: { pos: [], norm: [], uv: [], mat: null },
      glass: { pos: [], norm: [], uv: [], mat: null }
    };

    const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
    const nA = new THREE.Vector3(), nB = new THREE.Vector3(), nC = new THREE.Vector3();
    const mid = new THREE.Vector3();

    currentModel.traverse((child) => {
      if (!child.isMesh) return;
      const geo = child.geometry;
      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      const uvAttr = geo.attributes.uv;
      const index = geo.index;
      const triTotal = index ? index.count / 3 : posAttr.count / 3;
      const normalMat = new THREE.Matrix3().getNormalMatrix(child.matrixWorld);

      for (let t = 0; t < triTotal; t++) {
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

        vA.fromBufferAttribute(posAttr, i0).applyMatrix4(child.matrixWorld);
        vB.fromBufferAttribute(posAttr, i1).applyMatrix4(child.matrixWorld);
        vC.fromBufferAttribute(posAttr, i2).applyMatrix4(child.matrixWorld);

        mid.copy(vA).add(vB).add(vC).divideScalar(3);
        const nx = (mid.x - min.x) / (size.x || 1);
        const ny = (mid.y - min.y) / (size.y || 1);
        const nz = (mid.z - min.z) / (size.z || 1);

        let target = 'body';
        if (preset === 'house') {
          if (nz > 0.85 && ny < 0.62 && nx > 0.36 && nx < 0.64) target = 'doorL';
          else if (ny > 0.32 && ny < 0.64 && (nx < 0.25 || nx > 0.75)) target = 'glass';
        } else {
          // Veículo: frente (+Z), traseira (-Z), portas nas laterais e vidros na cabine
          if (ny > 0.36 && ny < 0.56 && nz > 0.64 && nz < 0.94 && nx > 0.16 && nx < 0.84) {
            target = 'hood';
          } else if (ny > 0.36 && ny < 0.56 && nz > 0.04 && nz < 0.26 && nx > 0.16 && nx < 0.84) {
            target = 'trunk';
          } else if (ny > 0.20 && ny < 0.54 && nz >= 0.32 && nz <= 0.62 && nx >= 0.82) {
            target = 'doorL';
          } else if (ny > 0.20 && ny < 0.54 && nz >= 0.32 && nz <= 0.62 && nx <= 0.18) {
            target = 'doorR';
          } else if (ny >= 0.56 && ny <= 0.90 && nz >= 0.24 && nz <= 0.66) {
            target = 'glass';
          }
        }

        const b = buckets[target];
        if (!b.mat) b.mat = Array.isArray(child.material) ? child.material[0].clone() : child.material.clone();
        b.pos.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);

        if (normAttr) {
          nA.fromBufferAttribute(normAttr, i0).applyMatrix3(normalMat).normalize();
          nB.fromBufferAttribute(normAttr, i1).applyMatrix3(normalMat).normalize();
          nC.fromBufferAttribute(normAttr, i2).applyMatrix3(normalMat).normalize();
          b.norm.push(nA.x, nA.y, nA.z, nB.x, nB.y, nB.z, nC.x, nC.y, nC.z);
        }
        if (uvAttr) {
          b.uv.push(
            uvAttr.getX(i0), uvAttr.getY(i0),
            uvAttr.getX(i1), uvAttr.getY(i1),
            uvAttr.getX(i2), uvAttr.getY(i2)
          );
        }
      }
    });

    const makePartMesh = (b, customMat) => {
      if (!b.pos.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      if (b.norm.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      else g.computeVertexNormals();
      if (b.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      return new THREE.Mesh(g, customMat || b.mat);
    };

    const riggedGroup = new THREE.Group();
    riggedGroup.name = 'ModeloArticulado';
    animPivots = [];

    const bodyMesh = makePartMesh(buckets.body);
    if (bodyMesh) { bodyMesh.name = 'Carroceria'; riggedGroup.add(bodyMesh); }

    const glassMesh = makePartMesh(buckets.glass);
    if (glassMesh) { glassMesh.name = 'Vidros_Cabine'; riggedGroup.add(glassMesh); }

    const attachPivot = (bucket, name, hingeFn, axis, openAngle) => {
      const mesh = makePartMesh(bucket);
      if (!mesh) return;
      const bb = new THREE.Box3().setFromObject(mesh);
      const hp = hingeFn(bb);
      const pivot = new THREE.Group();
      pivot.name = name;
      pivot.position.copy(hp);
      mesh.position.sub(hp);
      pivot.add(mesh);
      riggedGroup.add(pivot);
      animPivots.push({ pivot, axis, openAngle });
    };

    attachPivot(buckets.hood, 'Pivo_Capo', (bb) => new THREE.Vector3(cx, bb.max.y, bb.min.z), 'x', -0.72);
    attachPivot(buckets.trunk, 'Pivo_PortaMalas', (bb) => new THREE.Vector3(cx, bb.max.y, bb.max.z), 'x', 0.78);
    attachPivot(buckets.doorL, 'Pivo_PortaEsq', (bb) => new THREE.Vector3(bb.max.x, (bb.min.y + bb.max.y) / 2, bb.max.z), 'y', 1.05);
    attachPivot(buckets.doorR, 'Pivo_PortaDir', (bb) => new THREE.Vector3(bb.min.x, (bb.min.y + bb.max.y) / 2, bb.max.z), 'y', -1.05);

    scene.remove(currentModel);
    currentModel = riggedGroup;
    scene.add(currentModel);
    partsOpen = true;

    document.getElementById('stats').innerHTML =
      `✂️ <b>Peças separadas!</b> ${animPivots.length} dobradiças criadas.<br>` +
      `Toque em <b>Abrir/Fechar Partes</b> para testar ou em <b>Salvar .GLB</b>.`;
  }

  function analyzeAndDisplay(gltfScene, fileName) {
    if (currentModel) scene.remove(currentModel);
    originalColors.clear();
    currentModel = gltfScene;

    let triCount = 0;
    currentModel.traverse((child) => {
      if (child.isMesh) {
        const geo = child.geometry;
        if (geo.index) triCount += Math.round(geo.index.count / 3);
        else if (geo.attributes.position) triCount += Math.round(geo.attributes.position.count / 3);
        if (child.material && child.material.color) originalColors.set(child.uuid, child.material.color.clone());
      }
    });

    const box = new THREE.Box3().setFromObject(currentModel);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxAxis = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.0 / maxAxis;
    currentModel.scale.setScalar(scale);
    currentModel.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    scene.add(currentModel);
    registerExistingNamedParts(currentModel);

    const perf = triCount <= 6000 ? '✅ Leve para Redmi 14C / Infinix Hot 60i' : '⚠️ Acima de 6.000 triângulos';
    document.getElementById('stats').innerHTML =
      `<b>Arquivo:</b> ${fileName}<br><b>Malha:</b> ${triCount.toLocaleString('pt-BR')} triângulos • ${perf}`;
    document.getElementById('asset-name').value = fileName;
    updateGameCode(fileName);
  }

  const picker = document.getElementById('glb-picker');
  document.getElementById('btn-open-glb').addEventListener('click', () => picker.click());
  picker.addEventListener('change', function () {
    const file = this.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    new THREE.GLTFLoader().load(url, (gltf) => {
      analyzeAndDisplay(gltf.scene, file.name);
      URL.revokeObjectURL(url);
    });
    this.value = '';
  });

  document.getElementById('btn-auto-rig').addEventListener('click', () => {
    sliceMeshIntoHingedParts(document.getElementById('rig-preset').value);
  });

  document.getElementById('btn-glass-mode').addEventListener('click', () => {
    if (!currentModel) return;
    const glass = currentModel.getObjectByName('Vidros_Cabine');
    if (!glass) {
      document.getElementById('stats').textContent = 'Toque em Fatiar e Criar Dobradiças primeiro para separar os vidros.';
      return;
    }
    glass.material.transparent = true;
    glass.material.opacity = glass.material.opacity < 0.9 ? 1.0 : 0.38;
    glass.material.color.set(glass.material.opacity < 0.9 ? 0x93c5fd : 0xffffff);
    glass.material.needsUpdate = true;
  });

  document.getElementById('btn-toggle-parts').addEventListener('click', () => {
    if (!animPivots.length) {
      document.getElementById('stats').textContent = 'Toque em Fatiar e Criar Dobradiças primeiro.';
      return;
    }
    partsOpen = !partsOpen;
  });

  document.getElementById('btn-toggle-wire').addEventListener('click', () => {
    if (!currentModel) return;
    wireframeOn = !wireframeOn;
    currentModel.traverse((c) => { if (c.isMesh && c.material) c.material.wireframe = wireframeOn; });
  });

  document.getElementById('btn-apply-tint').addEventListener('click', () => {
    if (!currentModel) return;
    const hex = document.getElementById('tint-color').value;
    currentModel.traverse((c) => {
      if (c.isMesh && c.name !== 'Vidros_Cabine' && c.material?.color) c.material.color.set(hex);
    });
  });

  document.getElementById('btn-reset-mat').addEventListener('click', () => {
    if (!currentModel) return;
    currentModel.traverse((c) => {
      if (c.isMesh && c.material && originalColors.has(c.uuid)) c.material.color.copy(originalColors.get(c.uuid));
    });
  });

  document.getElementById('btn-zoom-in').addEventListener('click', () => { camDist = Math.max(1.0, camDist - 0.4); });
  document.getElementById('btn-zoom-out').addEventListener('click', () => { camDist = Math.min(7.0, camDist + 0.4); });

  document.getElementById('btn-copy-code').addEventListener('click', () => {
    const out = document.getElementById('code-output');
    out.select();
    navigator.clipboard?.writeText(out.value);
    document.getElementById('stats').innerHTML += '<br>📋 Código JS copiado!';
  });

  document.getElementById('btn-export-glb').addEventListener('click', () => {
    if (!currentModel || !THREE.GLTFExporter) return;
    new THREE.GLTFExporter().parse(currentModel, (glb) => {
      const blob = new Blob([glb], { type: 'model/gltf-binary' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = document.getElementById('asset-name').value.trim() || 'modelo_articulado.glb';
      a.click();
    }, { binary: true });
  });

  document.getElementById('btn-exit').addEventListener('click', () => {
    if (window.AndroidApp && window.AndroidApp.exitApp) window.AndroidApp.exitApp();
    else window.close();
  });
});
             
