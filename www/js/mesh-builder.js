window.MeshBuilder = {
  buildFromSpec: function (spec) {
    const group = new THREE.Group();
    group.name = spec.name || 'Modelo3DIA';
    group.userData.animParts = [];

    const toHex = (c, fallback) => {
      if (!c) return fallback;
      return parseInt(String(c).replace('#', '0x'), 16) || fallback;
    };

    // Materiais com flatShading para visual low-poly facetado estilo Blender
    const bodyMat = new THREE.MeshStandardMaterial({
      color: toHex(spec.primaryColor, 0x2ea043),
      roughness: 0.45,
      metalness: 0.08,
      flatShading: true
    });
    const trimDarkMat = new THREE.MeshStandardMaterial({
      color: 0x181c20,
      roughness: 0.75,
      flatShading: true
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.65,
      flatShading: true
    });
    const interiorMat = new THREE.MeshStandardMaterial({
      color: toHex(spec.secondaryColor, 0xb87344),
      roughness: 0.75,
      flatShading: true
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xa5d8ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      side: THREE.DoubleSide
    });

    const addBox = (parent, w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    if (spec.type === 'house') {
      const w = spec.width || 7.2;
      const d = spec.depth || 5.6;
      const h = spec.height || 3.0;
      const rooms = spec.rooms || 3;

      addBox(group, w + 2.4, 0.24, d + 2.4, 0, 0.12, 0, interiorMat);
      addBox(group, w, 0.14, d, 0, 0.28, 0, trimDarkMat);
      addBox(group, w, h, 0.24, 0, 0.3 + h / 2, -d / 2, bodyMat);
      addBox(group, 0.24, h, d, -w / 2, 0.3 + h / 2, 0, bodyMat);
      addBox(group, 0.24, h, d, w / 2, 0.3 + h / 2, 0, bodyMat);

      for (let i = 1; i < rooms; i++) {
        const rx = -w / 2 + (w / rooms) * i;
        addBox(group, 0.16, h * 0.85, d * 0.72, rx, 0.3 + (h * 0.85) / 2, -d * 0.12, bodyMat);
      }

      const roofPivot = new THREE.Group();
      roofPivot.position.set(0, 0.3 + h, -d / 2);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.0, 4),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65, flatShading: true })
      );
      roof.position.set(0, 1.0, d / 2);
      roof.rotation.y = Math.PI / 4;
      roofPivot.add(roof);
      group.add(roofPivot);
      group.userData.animParts.push({ pivot: roofPivot, axis: 'x', openAngle: -0.75 });
      return group;
    }

    if (spec.type === 'prop') {
      const parts = spec.parts || [{ w: 1, h: 1, d: 1, x: 0, y: 0.5, z: 0, role: 'primary' }];
      parts.forEach((p) => {
        const mat = p.role === 'secondary' ? interiorMat : (p.role === 'chrome' ? chromeMat : bodyMat);
        addBox(group, p.w || 0.8, p.h || 0.8, p.d || 0.8, p.x || 0, p.y || 0.4, p.z || 0, mat);
      });
      return group;
    }

    // =========================================================================
    // CARRO LOW-POLY FACETADO ESTILO BLENDER (PROPORÇÕES E VINCOS DA IMAGEM 2)
    // =========================================================================
    const len = spec.length || 3.80;
    const wid = spec.width || 1.66;
    const cabH = spec.cabinHeight || 0.74;
    const halfL = len / 2;
    const fZ = len * 0.31;
    const rZ = -len * 0.31;

    // 1. Silhueta lateral facetada com frente em cunha e caixas de roda poligonais
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-halfL + 0.12, 0.30);
    // Caixa de roda traseira poligonal (5 segmentos facetados)
    bodyShape.lineTo(rZ - 0.34, 0.30);
    bodyShape.lineTo(rZ - 0.28, 0.52);
    bodyShape.lineTo(rZ - 0.12, 0.63);
    bodyShape.lineTo(rZ + 0.12, 0.63);
    bodyShape.lineTo(rZ + 0.28, 0.52);
    bodyShape.lineTo(rZ + 0.34, 0.30);
    // Soleira entre eixos
    bodyShape.lineTo(fZ - 0.34, 0.30);
    // Caixa de roda dianteira poligonal
    bodyShape.lineTo(fZ - 0.28, 0.52);
    bodyShape.lineTo(fZ - 0.12, 0.63);
    bodyShape.lineTo(fZ + 0.12, 0.63);
    bodyShape.lineTo(fZ + 0.28, 0.52);
    bodyShape.lineTo(fZ + 0.34, 0.30);
    // Saia dianteira e bico inclinado característico
    bodyShape.lineTo(halfL - 0.08, 0.30);
    bodyShape.lineTo(halfL + 0.06, 0.56);
    bodyShape.lineTo(halfL - 0.02, 0.72);
    // Linha de cintura e traseira
    bodyShape.lineTo(len * 0.14, 0.76);
    bodyShape.lineTo(-len * 0.26, 0.76);
    bodyShape.lineTo(-halfL + 0.02, 0.71);
    bodyShape.lineTo(-halfL - 0.03, 0.54);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: wid - 0.14,
      bevelEnabled: true,
      bevelSegments: 1, // 1 segmento = chanfro facetado estilo Blender!
      steps: 1,
      bevelSize: 0.065,
      bevelThickness: 0.07
    });
    bodyGeo.rotateY(Math.PI / 2);
    bodyGeo.translate(-(wid - 0.14) / 2, 0, 0);
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    // Vinco central elevado no capô (como na imagem 2)
    const hoodRidge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, len * 0.33, 4),
      bodyMat
    );
    hoodRidge.rotation.x = Math.PI / 2 + 0.04;
    hoodRidge.rotation.y = Math.PI / 4;
    hoodRidge.scale.set(2.3, 1, 0.18);
    hoodRidge.position.set(0, 0.765, len * 0.31);
    group.add(hoodRidge);

    // Caixas de roda internas escuras + Arcos de para-lama facetados
    addBox(group, wid - 0.24, 0.08, len - 0.30, 0, 0.33, 0, trimDarkMat);
    [fZ, rZ].forEach((wz) => {
      addBox(group, wid - 0.22, 0.36, 0.70, 0, 0.49, wz, trimDarkMat);
      [-1, 1].forEach((side) => {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.042, 4, 7, Math.PI),
          bodyMat
        );
        arch.rotation.y = Math.PI / 2;
        arch.position.set(side * (wid * 0.495), 0.31, wz);
        group.add(arch);
      });
    });

    // 2. Frente completa: Grade preta recuada, 3 frisos cromados, faróis e piscas laranja
    addBox(group, wid * 0.86, 0.21, 0.06, 0, 0.56, halfL + 0.035, trimDarkMat);

    // 3 frisos horizontais prateados no centro da grade
    [-0.045, 0, 0.045].forEach((fy) => {
      addBox(group, wid * 0.50, 0.016, 0.03, 0, 0.55 + fy, halfL + 0.062, chromeMat);
    });

    // Emblema hexagonal no topo da grade
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 6), chromeMat);
    badge.rotation.x = Math.PI / 2;
    badge.scale.set(1.8, 1, 0.65);
    badge.position.set(0, 0.625, halfL + 0.068);
    group.add(badge);

    // Faróis redondos grandes com moldura preta profunda
    const headlights = spec.headlights || 2;
    const hxList = headlights === 4
      ? [-wid * 0.36, -wid * 0.23, wid * 0.23, wid * 0.36]
      : [-wid * 0.33, wid * 0.33];
    hxList.forEach((hx) => {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.07, 10), trimDarkMat);
      housing.rotation.x = Math.PI / 2;
      housing.position.set(hx, 0.56, halfL + 0.052);
      group.add(housing);

      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.082, 0.08, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, flatShading: true })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(hx, 0.56, halfL + 0.058);
      group.add(lens);
    });

    // Piscas laranja retangulares embaixo do para-choque dianteiro
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, flatShading: true });
    [-wid * 0.33, wid * 0.33].forEach((px) => {
      addBox(group, 0.15, 0.055, 0.05, px, 0.34, halfL + 0.02, amberMat);
    });

    // Para-choques dianteiro e traseiro facetados com batentes
    [-1, 1].forEach((dir) => {
      const bz = dir > 0 ? halfL + 0.11 : -halfL - 0.07;
      addBox(group, wid + 0.12, 0.095, 0.11, 0, 0.42, bz, chromeMat);
      [-wid * 0.31, wid * 0.31].forEach((ox) => {
        addBox(group, 0.065, 0.17, 0.13, ox, 0.43, bz + dir * 0.015, chromeMat);
      });
    });

    // Lanternas traseiras
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, flatShading: true });
    [-wid * 0.33, wid * 0.33].forEach((tx) => {
      addBox(group, 0.28, 0.09, 0.05, tx, 0.58, -halfL + 0.01, tailMat);
    });
                         // 3. Cabine facetada com teto arqueado e colunas largas estilo Imagem 2
    const beltY = 0.75;
    const roofY = beltY + cabH;

    // Teto facetado em 3 planos (centro plano + bordas caídas para dar volume)
    addBox(group, wid * 0.56, 0.06, len * 0.33, 0, roofY + 0.02, -0.09, bodyMat);
    [-1, 1].forEach((side) => {
      const roofSide = addBox(group, wid * 0.16, 0.055, len * 0.33, side * (wid * 0.33), roofY - 0.005, -0.09, bodyMat);
      roofSide.rotation.z = -side * 0.24;
    });
    const roofFront = addBox(group, wid * 0.72, 0.055, 0.12, 0, roofY - 0.005, len * 0.08, bodyMat);
    roofFront.rotation.x = 0.22;
    const roofRear = addBox(group, wid * 0.72, 0.055, 0.12, 0, roofY - 0.005, -len * 0.26, bodyMat);
    roofRear.rotation.x = -0.22;

    // Colunas A, B e C largas e chanfradas (dão a cara robusta do carro da imagem 2)
    const pillarSpecs = [
      // Colunas A (dianteiras inclinadas)
      [-wid * 0.39, beltY + cabH * 0.49,  len * 0.135, -0.36, -0.19, 0.075, 0.08],
      [ wid * 0.39, beltY + cabH * 0.49,  len * 0.135, -0.36,  0.19, 0.075, 0.08],
      // Colunas B (centrais)
      [-wid * 0.42, beltY + cabH * 0.49, -0.06,         0.00, -0.17, 0.065, 0.085],
      [ wid * 0.42, beltY + cabH * 0.49, -0.06,         0.00,  0.17, 0.065, 0.085],
      // Colunas C (traseiras largas com respiro)
      [-wid * 0.39, beltY + cabH * 0.49, -len * 0.275,  0.32, -0.19, 0.08,  0.16],
      [ wid * 0.39, beltY + cabH * 0.49, -len * 0.275,  0.32,  0.19, 0.08,  0.16]
    ];
    pillarSpecs.forEach(([px, py, pz, rx, rz, pw, pd]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(pw, cabH * 1.08, pd), bodyMat);
      p.position.set(px, py, pz);
      p.rotation.set(rx, 0, rz);
      group.add(p);
    });

    // Borrachas pretas ao redor dos vidros e aletas na coluna C
    [-1, 1].forEach((side) => {
      const frame = addBox(group, 0.025, cabH * 0.90, len * 0.36, side * (wid * 0.415), beltY + cabH * 0.47, -0.07, trimDarkMat);
      frame.rotation.z = side * 0.17;

      const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.34, cabH * 0.84), glassMat);
      sideGlass.position.set(side * (wid * 0.42), beltY + cabH * 0.47, -0.07);
      sideGlass.rotation.y = side * (Math.PI / 2);
      sideGlass.rotation.z = -side * 0.17;
      group.add(sideGlass);

      // Aletas de ventilação na coluna C
      for (let v = 0; v < 5; v++) {
        const vent = addBox(
          group, 0.02, 0.015, 0.09,
          side * (wid * 0.415), beltY + 0.18 + v * 0.055, -len * 0.26 - v * 0.018,
          trimDarkMat
        );
        vent.rotation.z = side * 0.19;
      }
    });

    // Para-brisa e vigia traseiro com moldura preta
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.74, cabH * 0.98), glassMat);
    ws.position.set(0, beltY + cabH * 0.49, len * 0.138);
    ws.rotation.x = -0.36;
    group.add(ws);

    const rw = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.74, cabH * 0.96), glassMat);
    rw.position.set(0, beltY + cabH * 0.49, -len * 0.278);
    rw.rotation.x = Math.PI + 0.32;
    group.add(rw);

    // 4. Interior caramelo visível pelos vidros (painel, volante, bancos)
    addBox(group, wid * 0.82, 0.19, 0.26, 0, 0.69, len * 0.13, interiorMat);
    const steer = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 6, 12), trimDarkMat);
    steer.position.set(wid * 0.22, 0.78, len * 0.05);
    steer.rotation.x = 0.52;
    group.add(steer);

    [-wid * 0.21, wid * 0.21].forEach((sx) => {
      addBox(group, 0.42, 0.11, 0.42, sx, 0.41, -0.01, interiorMat);
      const back = addBox(group, 0.40, 0.46, 0.10, sx, 0.64, -0.20, interiorMat);
      back.rotation.x = -0.14;
    });
    addBox(group, wid * 0.76, 0.12, 0.40, 0, 0.41, -len * 0.19, interiorMat);
    addBox(group, wid * 0.76, 0.44, 0.10, 0, 0.63, -len * 0.26, interiorMat);

    // 5. Motor no cofre e Estepe no porta-malas
    addBox(group, 0.34, 0.22, 0.44, 0, 0.52, fZ, trimDarkMat);
    const airCleaner = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12), chromeMat);
    airCleaner.position.set(0, 0.65, fZ);
    group.add(airCleaner);

    const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), trimDarkMat);
    spareTire.position.set(0, 0.46, rZ - 0.10);
    group.add(spareTire);

    // 6. Capô, Porta-Malas, Portas, Maçanetas e Retrovisores
    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, 0.76, len * 0.16);
    addBox(hoodPivot, wid * 0.72, 0.04, len * 0.31, 0, 0.01, len * 0.155, bodyMat);
    group.add(hoodPivot);
    group.userData.animParts.push({ pivot: hoodPivot, axis: 'x', openAngle: -0.78 });

    const trunkPivot = new THREE.Group();
    trunkPivot.position.set(0, 0.76, -len * 0.28);
    addBox(trunkPivot, wid * 0.72, 0.04, len * 0.20, 0, -0.01, -len * 0.10, bodyMat);
    group.add(trunkPivot);
    group.userData.animParts.push({ pivot: trunkPivot, axis: 'x', openAngle: 0.82 });

    [-1, 1].forEach((side) => {
      const doorPivot = new THREE.Group();
      doorPivot.position.set(side * (wid * 0.495), 0.56, len * 0.13);
      addBox(doorPivot, 0.04, 0.34, len * 0.24, 0, 0, -len * 0.12, bodyMat);
      // Maçaneta cromada e retrovisor angular
      addBox(doorPivot, 0.03, 0.035, 0.08, side * 0.025, 0.12, -len * 0.20, chromeMat);
      addBox(doorPivot, 0.12, 0.08, 0.06, side * 0.08, 0.21, -0.05, chromeMat);
      group.add(doorPivot);
      group.userData.animParts.push({ pivot: doorPivot, axis: 'y', openAngle: -side * 1.05 });
    });

    // 7. Quatro Rodas low-poly facetadas com aro prateado fundo e calota cromada (como na Imagem 2)
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.85, flatShading: true });
    [
      [ wid * 0.44, 0.28, fZ],
      [-wid * 0.44, 0.28, fZ],
      [ wid * 0.44, 0.28, rZ],
      [-wid * 0.44, 0.28, rZ]
    ].forEach(([wx, wy, wz]) => {
      const wheelGrp = new THREE.Group();
      wheelGrp.position.set(wx, wy, wz);
      const sideSign = wx > 0 ? 1 : -1;

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), tireMat);
      tire.rotation.z = Math.PI / 2;
      wheelGrp.add(tire);

      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.186, 12), chromeMat);
      dish.rotation.z = Math.PI / 2;
      wheelGrp.add(dish);

      const darkInner = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.19, 12), trimDarkMat);
      darkInner.rotation.z = Math.PI / 2;
      wheelGrp.add(darkInner);

      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.04, 10), chromeMat);
      hubCap.rotation.z = -sideSign * (Math.PI / 2);
      hubCap.position.x = sideSign * 0.095;
      wheelGrp.add(hubCap);

      group.add(wheelGrp);
    });

    return group;
  },

  toThreeJSCode: function (spec) {
    return `// Modelo Low-Poly Facetado estilo Blender - Criador 3D IA\n` +
      `const modelSpec = ${JSON.stringify(spec, null, 2)};\n` +
      `const customModel = window.MeshBuilder.buildFromSpec(modelSpec);\n` +
      `scene.add(customModel);`;
  }
};
                                        
