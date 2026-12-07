window.addEventListener('DOMContentLoaded', function () {
  const SLOT_LABELS = [
    '1. Frente / 3-4',
    '2. Traseira / 3-4',
    '3. Lateral',
    '4. Painel / Planta',
    '5. Bancos / Cômodos',
    '6. Detalhe Extra'
  ];

  const images = new Array(6).fill(null);
  let activeSlot = 0;
  let currentSpec = null;
  let currentModel = null;
  let partsOpen = false;

  // Cena 3D
  const canvas = document.getElementById('canvas3d');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(4.5, 2.8, 4.8);
  camera.lookAt(0, 0.8, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.1));
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
  dirLight.position.set(6, 10, 6);
  scene.add(dirLight);
  scene.add(new THREE.GridHelper(12, 12, 0x334155, 0x1e293b));

  function resizeViewer() {
    const rect = canvas.parentElement.getBoundingClientRect();
    camera.aspect = Math.max(0.1, rect.width / Math.max(1, rect.height));
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height);
  }
  window.addEventListener('resize', resizeViewer);
  resizeViewer();

  // Girar modelo com o dedo
  let dragging = false, lastX = 0, rotY = 0.6;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.012;
    lastX = e.clientX;
  });

  function renderSpec(spec) {
    currentSpec = spec;
    if (currentModel) scene.remove(currentModel);
    currentModel = window.MeshBuilder.buildFromSpec(spec);
    scene.add(currentModel);
    document.getElementById('code-output').value = window.MeshBuilder.toThreeJSCode(spec);
  }

  function animate() {
    requestAnimationFrame(animate);
    if (currentModel) {
      currentModel.rotation.y = rotY;
      (currentModel.userData.animParts || []).forEach((p) => {
        const target = partsOpen ? p.openAngle : 0;
        p.pivot.rotation[p.axis] += (target - p.pivot.rotation[p.axis]) * 0.12;
      });
    }
    renderer.render(scene, camera);
  }
  animate();

  // Montar os 6 slots de imagem
  const grid = document.getElementById('slots-grid');
  const picker = document.getElementById('file-picker');

  SLOT_LABELS.forEach((label, idx) => {
    const div = document.createElement('div');
    div.className = 'slot';
    div.innerHTML = `<span>${label}</span>`;
    div.addEventListener('click', () => {
      activeSlot = idx;
      picker.click();
    });
    grid.appendChild(div);
  });

  picker.addEventListener('change', function () {
    const file = this.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const dataUrl = ev.target.result;
      const base64 = dataUrl.split(',')[1];
      images[activeSlot] = { mimeType: file.type || 'image/jpeg', data: base64, label: SLOT_LABELS[activeSlot] };
      const slotEl = grid.children[activeSlot];
      slotEl.innerHTML = `<img src="${dataUrl}" /><span>${SLOT_LABELS[activeSlot]}</span>`;
    };
    reader.readAsDataURL(file);
    this.value = '';
  });

  // Gerenciar API Key
  const savedKey = localStorage.getItem('WALLEN_GEMINI_KEY') || '';
  document.getElementById('api-key-input').value = savedKey;
  document.getElementById('btn-toggle-key').addEventListener('click', () => {
    const box = document.getElementById('key-box');
    box.style.display = box.style.display === 'none' ? 'flex' : 'none';
  });
  document.getElementById('btn-save-key').addEventListener('click', () => {
    localStorage.setItem('WALLEN_GEMINI_KEY', document.getElementById('api-key-input').value.trim());
    document.getElementById('key-box').style.display = 'none';
    document.getElementById('status').textContent = 'Chave salva com sucesso!';
  });

  // Demo rápida sem precisar de internet
  document.getElementById('btn-demo').addEventListener('click', () => {
    const type = document.getElementById('model-type').value;
    const demo = type === 'house'
      ? { type: 'house', name: 'CasaFazenda', width: 7.4, depth: 5.8, height: 3.0, rooms: 4, primaryColor: '#fef3c7', secondaryColor: '#78350f' }
      : { type: 'car', name: 'SedaClassico', length: 3.95, width: 1.68, cabinHeight: 0.88, headlights: 4, primaryColor: '#166534', secondaryColor: '#c27849' };
    renderSpec(demo);
    document.getElementById('status').textContent = 'Modelo Demo carregado! Gire com o dedo ou toque em Abrir/Fechar Partes.';
  });

  // Chamada Multimodal para até 6 imagens
  document.getElementById('btn-generate').addEventListener('click', async () => {
    const apiKey = (localStorage.getItem('WALLEN_GEMINI_KEY') || '').trim();
    if (!apiKey) {
      document.getElementById('key-box').style.display = 'flex';
      document.getElementById('status').textContent = 'Cole sua GEMINI_API_KEY acima primeiro.';
      return;
    }

    const loaded = images.filter(Boolean);
    if (loaded.length === 0) {
      document.getElementById('status').textContent = 'Selecione pelo menos 1 imagem de referência nos quadrados acima.';
      return;
    }

    const modelType = document.getElementById('model-type').value;
    const notes = document.getElementById('extra-notes').value;
    document.getElementById('status').textContent = `Analisando ${loaded.length} imagem(ns) com IA...`;

    const prompt = `Analise estas ${loaded.length} imagens de referência (${loaded.map(i => i.label).join(', ')}). Tipo: ${modelType}. Notas: ${notes}. ` +
      `Retorne APENAS um JSON válido (sem markdown) com as medidas e cores extraídas das fotos: ` +
      `{"type":"${modelType}","name":"ModeloCustom","primaryColor":"#166534","secondaryColor":"#c27849","length":3.9,"width":1.68,"depth":5.6,"height":3.0,"cabinHeight":0.86,"headlights":4,"rooms":3,"parts":[{"w":1,"h":1,"d":1,"x":0,"y":0.5,"z":0,"role":"primary"}]}`;

    const parts = [{ text: prompt }];
    loaded.forEach((img) => {
      parts.push({ text: `Referência ${img.label}:` });
      parts.push({ inline_data: { mime_type: img.mimeType, data: img.data } });
    });

    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts }] })
      });
      const data = await res.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleanJson = rawText.replace(/```json|```/g, '').trim();
      const spec = JSON.parse(cleanJson);
      renderSpec(spec);
      document.getElementById('status').textContent = 'Modelo 3D gerado a partir das suas imagens!';
    } catch (err) {
      document.getElementById('status').textContent = 'Erro ao gerar: ' + err.message;
    }
  });

  // Botões da barra 3D
  document.getElementById('btn-toggle-parts').addEventListener('click', () => { partsOpen = !partsOpen; });
  document.getElementById('btn-copy-code').addEventListener('click', () => {
    const out = document.getElementById('code-output');
    out.select();
    navigator.clipboard?.writeText(out.value);
    document.getElementById('status').textContent = 'Código Three.js copiado!';
  });
  document.getElementById('btn-export-glb').addEventListener('click', () => {
    if (!currentModel || !THREE.GLTFExporter) return;
    const exporter = new THREE.GLTFExporter();
    exporter.parse(currentModel, function (glb) {
      const blob = new Blob([glb], { type: 'model/gltf-binary' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (currentSpec?.name || 'modelo3d') + '.glb';
      a.click();
    }, { binary: true });
  });

  document.getElementById('btn-exit').addEventListener('click', () => {
    if (window.AndroidApp && window.AndroidApp.exitApp) window.AndroidApp.exitApp();
    else window.close();
  });
});
      
