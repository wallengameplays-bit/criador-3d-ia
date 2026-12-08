window.addEventListener('DOMContentLoaded', function () {
  let slotCount = 6;
  const images = new Array(8).fill(null);
  let activeSlot = 0;
  let currentSpec = null;
  let currentModel = null;
  let partsOpen = false;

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

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function (ev) {
        const img = new Image();
        img.onerror = reject;
        img.onload = function () {
          const maxDim = 768;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          const dataUrl = c.toDataURL('image/jpeg', 0.72);
          resolve({ dataUrl, base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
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
    for (let i = 0; i < slotCount; i++) {
      const div = document.createElement('div');
      div.className = 'slot';
      const item = images[i];
      div.innerHTML = item
        ? `<img src="${item.dataUrl}" /><span>Ref #${i + 1}</span>`
        : `<span>+ Ref #${i + 1}<br>(Qualquer ângulo)</span>`;
      div.addEventListener('click', () => {
        activeSlot = i;
        picker.click();
      });
      grid.appendChild(div);
    }
  }
  renderSlots();
            document.getElementById('btn-add-slot').addEventListener('click', () => {
    if (slotCount < 8) {
      slotCount++;
      renderSlots();
    }
  });

  document.getElementById('btn-clear-slots').addEventListener('click', () => {
    for (let i = 0; i < 8; i++) images[i] = null;
    renderSlots();
    document.getElementById('status').textContent = 'Fotos limpas.';
  });

  picker.addEventListener('change', async function () {
    const file = this.files[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      images[activeSlot] = compressed;
      renderSlots();
    } catch (e) {
      document.getElementById('status').textContent = 'Erro ao carregar foto: ' + e.message;
    }
    this.value = '';
  });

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

  document.getElementById('btn-demo').addEventListener('click', () => {
    const type = document.getElementById('model-type').value;
    const demo = type === 'house'
      ? { type: 'house', name: 'CasaFazenda', width: 7.4, depth: 5.8, height: 3.0, rooms: 4, primaryColor: '#fef3c7', secondaryColor: '#78350f' }
      : { type: 'car', name: 'SedaClassico', length: 3.95, width: 1.68, cabinHeight: 0.88, headlights: 4, primaryColor: '#166534', secondaryColor: '#c27849' };
    renderSpec(demo);
    document.getElementById('status').textContent = 'Demo carregada! Gire com o dedo ou toque em Abrir/Fechar Partes.';
  });

  document.getElementById('btn-generate').addEventListener('click', async () => {
    const apiKey = (localStorage.getItem('WALLEN_GEMINI_KEY') || '').trim();
    if (!apiKey) {
      document.getElementById('key-box').style.display = 'flex';
      document.getElementById('status').textContent = 'Cole sua GEMINI_API_KEY acima primeiro.';
      return;
    }

    const loaded = images.filter(Boolean);
    if (loaded.length === 0) {
      document.getElementById('status').textContent = 'Toque em pelo menos 1 quadrado para escolher uma foto.';
      return;
    }

    const modelType = document.getElementById('model-type').value;
    const notes = document.getElementById('extra-notes').value;

    const prompt = `Analise estas ${loaded.length} imagens de referencia (podem mostrar frente, traseira, lateral, motor, porta-malas, painel, bancos ou planta). Tipo: ${modelType}. Notas: ${notes}. ` +
      `Extraia cores principais (primaryColor = carroceria/parede, secondaryColor = bancos/piso), proporcoes e quantidade de farois ou comodos. ` +
      `Retorne SOMENTE JSON valido neste formato exato: {"type":"${modelType}","name":"Modelo3D","primaryColor":"#166534","secondaryColor":"#c27849","length":3.9,"width":1.68,"depth":5.6,"height":3.0,"cabinHeight":0.86,"headlights":2,"rooms":3,"parts":[{"w":1,"h":1,"d":1,"x":0,"y":0.5,"z":0,"role":"primary"}]}`;

    const parts = [{ text: prompt }];
    loaded.forEach((img, idx) => {
      parts.push({ text: `Imagem ${idx + 1}:` });
      parts.push({ inline_data: { mime_type: img.mimeType, data: img.base64 } });
    });

    const modelsToTry = ['gemini-3-flash-preview', 'gemini-flash-latest'];
    let lastError = '';

    for (const modelName of modelsToTry) {
      try {
        document.getElementById('status').textContent = `Analisando ${loaded.length} foto(s) com ${modelName}...`;
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        });

        const rawResponse = await res.text();
        if (!res.ok) {
          lastError = `HTTP ${res.status}: ${rawResponse.slice(0, 140)}`;
          if (res.status === 404) continue;
          throw new Error(lastError);
        }

        const data = JSON.parse(rawResponse);
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!rawText) throw new Error('Resposta vazia da IA.');

        const cleanJson = rawText.replace(/```json|```/g, '').trim();
        const spec = JSON.parse(cleanJson);
        renderSpec(spec);
        document.getElementById('status').textContent = 'Sucesso! Modelo 3D gerado a partir das suas fotos.';
        lastError = '';
        break;
      } catch (err) {
        lastError = err.message;
        if (!String(err.message).includes('404')) break;
      }
    }

    if (lastError) {
      document.getElementById('status').textContent = 'Erro: ' + lastError;
    }
  });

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
              
