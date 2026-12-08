window.addEventListener('DOMContentLoaded', function () {
  const VIEW_LABELS = [
    '1. Frente (Obrigatória)',
    '2. Esquerda (Opcional)',
    '3. Traseira (Opcional)',
    '4. Direita (Opcional)'
  ];

  const filesData = [null, null, null, null];
  let activeSlot = 0;
  let currentModel = null;
  let lastGlbUrl = '';

  const canvas = document.getElementById('canvas3d');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 100);
  camera.position.set(2.4, 1.4, 2.6);
  camera.lookAt(0, 0.3, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputEncoding = THREE.sRGBEncoding;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 1.3));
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

  let dragging = false, lastX = 0, rotY = 0.5, camDist = 2.8;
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
    camera.lookAt(0, 0.35, 0);
    renderer.render(scene, camera);
  }
  animate();

  function prepareImageBlob(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const maxDim = 900;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          const dataUrl = c.toDataURL('image/jpeg', 0.85);
          c.toBlob((blob) => resolve({ blob, dataUrl }), 'image/jpeg', 0.85);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const grid = document.getElementById('slots-grid');
  const picker = document.getElementById('file-picker');

  function renderSlots() {
    grid.innerHTML = '';
    VIEW_LABELS.forEach((label, idx) => {
      const div = document.createElement('div');
      div.className = 'slot';
      const item = filesData[idx];
      div.innerHTML = item
        ? `<img src="${item.dataUrl}" /><span>${label}</span>`
        : `<span>${label}</span>`;
      div.addEventListener('click', () => {
        activeSlot = idx;
        picker.click();
      });
      grid.appendChild(div);
    });
  }
  renderSlots();

  picker.addEventListener('change', async function () {
    const file = this.files[0];
    if (!file) return;
    filesData[activeSlot] = await prepareImageBlob(file);
    renderSlots();
    this.value = '';
  });

  document.getElementById('btn-clear').addEventListener('click', () => {
    for (let i = 0; i < 4; i++) filesData[i] = null;
    renderSlots();
    document.getElementById('status').textContent = 'Fotos limpas.';
  });

  const savedKey = localStorage.getItem('WALLEN_TRIPO_KEY') || '';
  document.getElementById('api-key-input').value = savedKey;
  document.getElementById('btn-toggle-key').addEventListener('click', () => {
    const box = document.getElementById('key-box');
    box.style.display = box.style.display === 'none' ? 'flex' : 'none';
  });
  document.getElementById('btn-save-key').addEventListener('click', () => {
    localStorage.setItem('WALLEN_TRIPO_KEY', document.getElementById('api-key-input').value.trim());
    document.getElementById('key-box').style.display = 'none';
    document.getElementById('status').textContent = 'Chave Tripo3D salva!';
  });
                            // Envia a imagem via multipart nativo ou fetch sem restrição CORS
  async function uploadToTripo(apiKey, item) {
    const boundary = '----WallenTripoBoundary' + Date.now();
    const headerPart =
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="ref.jpg"\r\n` +
      `Content-Type: image/jpeg\r\n\r\n`;
    const footerPart = `\r\n--${boundary}--\r\n`;

    const enc = new TextEncoder();
    const imgBytes = new Uint8Array(await item.blob.arrayBuffer());
    const hBytes = enc.encode(headerPart);
    const fBytes = enc.encode(footerPart);

    const bodyBytes = new Uint8Array(hBytes.length + imgBytes.length + fBytes.length);
    bodyBytes.set(hBytes, 0);
    bodyBytes.set(imgBytes, hBytes.length);
    bodyBytes.set(fBytes, hBytes.length + imgBytes.length);

    const res = await fetch('https://api.tripo3d.ai/v2/openapi/upload', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      body: bodyBytes
    });

    const json = await res.json();
    if (!res.ok || json.code !== 0) {
      throw new Error(json.message || `Falha no upload (${res.status})`);
    }
    return json.data.image_token;
  }

  function loadGlbInViewer(url) {
    const loader = new THREE.GLTFLoader();
    loader.load(url, (gltf) => {
      if (currentModel) scene.remove(currentModel);
      currentModel = gltf.scene;

      const box = new THREE.Box3().setFromObject(currentModel);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxAxis = Math.max(size.x, size.y, size.z) || 1;
      const scale = 1.8 / maxAxis;
      currentModel.scale.setScalar(scale);
      currentModel.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      scene.add(currentModel);
      document.getElementById('status').textContent = 'Modelo 3D real carregado! Gire com o dedo ou baixe o .GLB.';
    }, undefined, (err) => {
      document.getElementById('status').textContent = 'Erro ao carregar .GLB: ' + (err.message || err);
    });
  }

  document.getElementById('btn-generate').addEventListener('click', async () => {
    const apiKey = (localStorage.getItem('WALLEN_TRIPO_KEY') || '').trim();
    if (!apiKey) {
      document.getElementById('key-box').style.display = 'flex';
      document.getElementById('status').textContent = 'Cole sua Tripo API Key (tsk_...) acima primeiro.';
      return;
    }

    if (!filesData[0]) {
      document.getElementById('status').textContent = 'Envie pelo menos a foto 1 (Frente).';
      return;
    }

    try {
      document.getElementById('status').textContent = 'Enviando imagens para o servidor 3D...';
      const tokens = [null, null, null, null];
      for (let i = 0; i < 4; i++) {
        if (filesData[i]) {
          tokens[i] = await uploadToTripo(apiKey, filesData[i]);
        }
      }

      const activeCount = tokens.filter(Boolean).length;
      const payload = activeCount > 1
        ? {
            type: 'multiview_to_model',
            files: tokens.map((t) => (t ? { type: 'jpg', file_token: t } : {})),
            face_limit: 4500
          }
        : {
            type: 'image_to_model',
            file: { type: 'jpg', file_token: tokens[0] },
            face_limit: 4500
          };

      document.getElementById('status').textContent = 'Reconstruindo malha 3D (~30s)...';
      const taskRes = await fetch('https://api.tripo3d.ai/v2/openapi/task', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const taskJson = await taskRes.json();
      if (!taskRes.ok || taskJson.code !== 0) {
        throw new Error(taskJson.message || `Erro ao iniciar tarefa (${taskRes.status})`);
      }

      const taskId = taskJson.data.task_id;

      for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise((r) => setTimeout(r, 3000));
        const pollRes = await fetch(`https://api.tripo3d.ai/v2/openapi/task/${taskId}`, {
          headers: { 'Authorization': `Bearer ${apiKey}` }
        });
        const pollJson = await pollRes.json();
        const task = pollJson.data || {};
        document.getElementById('status').textContent = `Gerando malha 3D: ${task.progress || 0}% (${task.status || 'running'})...`;

        if (task.status === 'success') {
          const modelUrl = task.output?.pbr_model || task.output?.model;
          if (!modelUrl) throw new Error('URL do modelo .GLB não retornada.');
          lastGlbUrl = modelUrl;
          loadGlbInViewer(modelUrl);
          return;
        }
        if (task.status === 'failed' || task.status === 'cancelled') {
          throw new Error('A geração falhou no servidor.');
        }
      }
      throw new Error('Tempo limite excedido.');
    } catch (err) {
      document.getElementById('status').textContent = 'Erro: ' + err.message;
    }
  });

  document.getElementById('btn-zoom-in').addEventListener('click', () => { camDist = Math.max(1.0, camDist - 0.4); });
  document.getElementById('btn-zoom-out').addEventListener('click', () => { camDist = Math.min(7.0, camDist + 0.4); });
  document.getElementById('btn-export-glb').addEventListener('click', () => {
    if (!lastGlbUrl) {
      document.getElementById('status').textContent = 'Gere um modelo primeiro antes de salvar.';
      return;
    }
    const a = document.createElement('a');
    a.href = lastGlbUrl;
    a.download = 'modelo_vivendo_e_conquistando.glb';
    a.click();
  });

  document.getElementById('btn-exit').addEventListener('click', () => {
    if (window.AndroidApp && window.AndroidApp.exitApp) window.AndroidApp.exitApp();
    else window.close();
  });
});
                                                             
