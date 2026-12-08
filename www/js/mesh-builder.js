window.MeshBuilder = {
  // Constrói uma malha poligonal simétrica contínua a partir de seções transversais (como no Blender)
  buildLoftShell: function (stations, mat) {
    const positions = [];
    const pushQuad = (a, b, c, d) => {
      positions.push(
        a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2],
        a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]
      );
    };

    const rings = stations.map((st) => {
      const { z, yBot, yBelt, yShoulder, yRoof, wBot, wMid, wBelt, wRoof, arch } = st;
      if (arch) {
        // Estação recortada em arco poligonal sobre a caixa de roda
        return [
          [ 0,          yBot + 0.25, z],
          [ wBot * 0.62, yBot + 0.25, z],
          [ wMid,       yBot + 0.27, z],
          [ wMid,       yShoulder,   z],
          [ wBelt,      yBelt,       z],
          [ wRoof,      yRoof,       z],
          [-wRoof,      yRoof,       z],
          [-wBelt,      yBelt,       z],
          [-wMid,       yShoulder,   z],
          [-wMid,       yBot + 0.27, z],
          [-wBot * 0.62, yBot + 0.25, z]
        ];
      }
      return [
        [ 0,      yBot,      z],
        [ wBot,   yBot,      z],
        [ wMid,   yShoulder, z],
        [ wBelt,  yBelt,     z],
        [ wRoof,  yRoof,     z],
        [-wRoof,  yRoof,     z],
        [-wBelt,  yBelt,     z],
        [-wMid,   yShoulder, z],
        [-wBot,   yBot,      z]
      ];
    });

    // Normaliza todas as estações para 11 pontos para costurar os triângulos sem frestas
    const normRings = stations.map((st) => {
      const { z, yBot, yBelt, yShoulder, yRoof, wBot, wMid, wBelt, wRoof, arch } = st;
      const yb = arch ? yBot + 0.26 : yBot;
      const wb = arch ? wBot * 0.72 : wBot;
      return [
        [ 0,          yb,        z],
        [ wb * 0.65,  yb,        z],
        [ wMid,       yb + 0.03, z],
        [ wMid * 1.02, yShoulder, z],
        [ wBelt,      yBelt,     z],
        [ wRoof,      yRoof,     z],
        [-wRoof,      yRoof,     z],
        [-wBelt,      yBelt,     z],
        [-wMid * 1.02, yShoulder, z],
        [-wMid,       yb + 0.03, z],
        [-wb * 0.65,  yb,        z]
      ];
    });

    for (let i = 0; i < normRings.length - 1; i++) {
      const r1 = normRings[i];
      const r2 = normRings[i + 1];
      for (let j = 0; j < r1.length; j++) {
        const jNext = (j + 1) % r1.length;
        pushQuad(r1[j], r2[j], r2[jNext], r1[jNext]);
      }
    }

    // Fechar tampa frontal e traseira da malha
    const front = normRings[0];
    const back = normRings[normRings.length - 1];
    for (let j = 1; j < front.length - 1; j++) {
      positions.push(
        front[0][0], front[0][1], front[0][2],
        front[j + 1][0], front[j + 1][1], front[j + 1][2],
        front[j][0], front[j][1], front[j][2]
      );
      positions.push(
        back[0][0], back[0][1], back[0][2],
        back[j][0], back[j][1], back[j][2],
        back[j + 1][0], back[j + 1][1], back[j + 1][2]
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  },

  buildFromSpec: function (spec) {
    const group = new THREE.Group();
    group.name = spec.name || 'Modelo3DIA';
    group.userData.animParts = [];

    const toHex = (c, fallback) => {
      if (!c) return fallback;
      return parseInt(String(c).replace('#', '0x'), 16) || fallback;
    };

    const bodyMat = new THREE.MeshStandardMaterial({
      color: toHex(spec.primaryColor, 0x2ea043),
      roughness: 0.42,
      metalness: 0.08,
      flatShading: true
    });
    const trimDarkMat = new THREE.MeshStandardMaterial({
      color: 0x181c20,
      roughness: 0.78,
      flatShading: true
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.7,
      flatShading: true
    });
    const interiorMat = new THREE.MeshStandardMaterial({
      color: toHex(spec.secondaryColor, 0xb87344),
      roughness: 0.75,
      flatShading: true
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
      side: THREE.DoubleSide
    });
            if (spec.type === 'house') {
      const w = spec.width || 7.2;
      const d = spec.depth || 5.6;
      const h = spec.height || 3.0;
      const rooms = spec.rooms || 3;
      const addB = (pw, ph, pd, px, py, pz, m) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), m);
        mesh.position.set(px, py, pz);
        group.add(mesh);
      };
      addB(w + 2.4, 0.24, d + 2.4, 0, 0.12, 0, interiorMat);
      addB(w, 0.14, d, 0, 0.28, 0, trimDarkMat);
      addB(w, h, 0.24, 0, 0.3 + h / 2, -d / 2, bodyMat);
      addB(0.24, h, d, -w / 2, 0.3 + h / 2, 0, bodyMat);
      addB(0.24, h, d, w / 2, 0.3 + h / 2, 0, bodyMat);
      for (let i = 1; i < rooms; i++) {
        addB(0.16, h * 0.85, d * 0.72, -w / 2 + (w / rooms) * i, 0.3 + (h * 0.85) / 2, -d * 0.12, bodyMat);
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

    // =========================================================================
    // MALHA POLIGONAL CONTÍNUA (CHEVETTE TUBARÃO LOW-POLY ESTILO BLENDER)
    // =========================================================================
    const len = spec.length || 3.82;
    const wid = spec.width || 1.66;
    const halfW = wid / 2;
    const halfL = len / 2;
    const fZ = len * 0.31;
    const rZ = -len * 0.31;

    // 1. Casca inferior única (do bico dianteiro até o painel traseiro, com vincos e caixas de roda)
    const lowerStations = [
      // Bico inclinado dianteiro (nariz de tubarão)
      { z:  halfL + 0.05, yBot: 0.34, yShoulder: 0.56, yBelt: 0.66, yRoof: 0.68, wBot: halfW * 0.82, wMid: halfW * 0.92, wBelt: halfW * 0.86, wRoof: halfW * 0.45, arch: false },
      { z:  halfL - 0.06, yBot: 0.31, yShoulder: 0.58, yBelt: 0.72, yRoof: 0.74, wBot: halfW * 0.90, wMid: halfW * 0.98, wBelt: halfW * 0.92, wRoof: halfW * 0.52, arch: false },
      // Caixa de roda dianteira
      { z:  fZ + 0.24,    yBot: 0.31, yShoulder: 0.60, yBelt: 0.74, yRoof: 0.76, wBot: halfW * 0.92, wMid: halfW * 1.02, wBelt: halfW * 0.95, wRoof: halfW * 0.55, arch: true  },
      { z:  fZ,           yBot: 0.31, yShoulder: 0.61, yBelt: 0.75, yRoof: 0.77, wBot: halfW * 0.92, wMid: halfW * 1.03, wBelt: halfW * 0.95, wRoof: halfW * 0.55, arch: true  },
      { z:  fZ - 0.24,    yBot: 0.31, yShoulder: 0.61, yBelt: 0.75, yRoof: 0.77, wBot: halfW * 0.92, wMid: halfW * 1.02, wBelt: halfW * 0.95, wRoof: halfW * 0.55, arch: true  },
      // Base do para-brisa e laterais das portas
      { z:  len * 0.14,   yBot: 0.31, yShoulder: 0.62, yBelt: 0.76, yRoof: 0.77, wBot: halfW * 0.93, wMid: halfW * 1.00, wBelt: halfW * 0.94, wRoof: halfW * 0.86, arch: false },
      { z: -len * 0.08,   yBot: 0.31, yShoulder: 0.62, yBelt: 0.76, yRoof: 0.76, wBot: halfW * 0.93, wMid: halfW * 1.00, wBelt: halfW * 0.94, wRoof: halfW * 0.86, arch: false },
      // Caixa de roda traseira
      { z:  rZ + 0.24,    yBot: 0.31, yShoulder: 0.61, yBelt: 0.75, yRoof: 0.75, wBot: halfW * 0.92, wMid: halfW * 1.02, wBelt: halfW * 0.94, wRoof: halfW * 0.82, arch: true  },
      { z:  rZ,           yBot: 0.31, yShoulder: 0.60, yBelt: 0.74, yRoof: 0.74, wBot: halfW * 0.92, wMid: halfW * 1.03, wBelt: halfW * 0.94, wRoof: halfW * 0.72, arch: true  },
      { z:  rZ - 0.24,    yBot: 0.31, yShoulder: 0.59, yBelt: 0.73, yRoof: 0.73, wBot: halfW * 0.90, wMid: halfW * 1.00, wBelt: halfW * 0.91, wRoof: halfW * 0.65, arch: true  },
      // Painel traseiro inclinado
      { z: -halfL + 0.03, yBot: 0.33, yShoulder: 0.56, yBelt: 0.70, yRoof: 0.71, wBot: halfW * 0.85, wMid: halfW * 0.94, wBelt: halfW * 0.88, wRoof: halfW * 0.55, arch: false },
      { z: -halfL - 0.03, yBot: 0.36, yShoulder: 0.53, yBelt: 0.66, yRoof: 0.67, wBot: halfW * 0.80, wMid: halfW * 0.88, wBelt: halfW * 0.82, wRoof: halfW * 0.50, arch: false }
    ];
    group.add(this.buildLoftShell(lowerStations, bodyMat));

    // 2. Molduras salientes dos arcos de roda (como na imagem 2)
    [fZ, rZ].forEach((wz) => {
      [-1, 1].forEach((side) => {
        const fenderLip = new THREE.Mesh(
          new THREE.TorusGeometry(0.33, 0.045, 4, 8, Math.PI),
          bodyMat
        );
        fenderLip.rotation.y = Math.PI / 2;
        fenderLip.position.set(side * (halfW * 0.99), 0.31, wz);
        group.add(fenderLip);
      });
    });

    // 3. Frente: Grade preta recuada, 3 frisos cromados, emblema, faróis e piscas laranja
    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      group.add(m);
      return m;
    };

    addBox(wid * 0.82, 0.19, 0.05, 0, 0.56, halfL + 0.04, trimDarkMat);
    [-0.042, 0, 0.042].forEach((fy) => {
      addBox(wid * 0.46, 0.015, 0.025, 0, 0.55 + fy, halfL + 0.064, chromeMat);
    });

    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 6), chromeMat);
    badge.rotation.x = Math.PI / 2;
    badge.scale.set(1.85, 1, 0.65);
    badge.position.set(0, 0.62, halfL + 0.07);
    group.add(badge);

    const hxList = (spec.headlights || 2) === 4
      ? [-wid * 0.35, -wid * 0.22, wid * 0.22, wid * 0.35]
      : [-wid * 0.31, wid * 0.31];
    hxList.forEach((hx) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.108, 0.065, 12), trimDarkMat);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(hx, 0.56, halfL + 0.052);
      group.add(bezel);

      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.075, 12),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.18, flatShading: true })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(hx, 0.56, halfL + 0.058);
      group.add(lens);
    });

    const amberMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, flatShading: true });
    [-wid * 0.31, wid * 0.31].forEach((px) => {
      addBox(0.15, 0.052, 0.045, px, 0.35, halfL + 0.025, amberMat);
    });

    // Para-choques facetados com batentes e lanternas traseiras
    [-1, 1].forEach((dir) => {
      const bz = dir > 0 ? halfL + 0.10 : -halfL - 0.06;
      addBox(wid + 0.08, 0.09, 0.10, 0, 0.42, bz, chromeMat);
      [-wid * 0.29, wid * 0.29].forEach((ox) => {
        addBox(0.062, 0.165, 0.125, ox, 0.43, bz + dir * 0.015, chromeMat);
      });
    });

    const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, flatShading: true });
    [-wid * 0.31, wid * 0.31].forEach((tx) => {
      addBox(0.26, 0.085, 0.045, tx, 0.57, -halfL - 0.01, tailMat);
    });
                    // 4. Cabine fechada com teto abobadado, colunas inclinadas largas e vidros embutidos
    const beltY = 0.75;
    const roofY = beltY + (spec.cabinHeight || 0.72);

    // Teto facetado abobadado (curvado nas 4 direções como no Blender)
    const roofStations = [
      { z:  len * 0.08, yBot: roofY - 0.04, yShoulder: roofY - 0.03, yBelt: roofY - 0.02, yRoof: roofY - 0.01, wBot: halfW * 0.72, wMid: halfW * 0.72, wBelt: halfW * 0.68, wRoof: halfW * 0.42, arch: false },
      { z:  len * 0.02, yBot: roofY - 0.02, yShoulder: roofY - 0.01, yBelt: roofY + 0.01, yRoof: roofY + 0.03, wBot: halfW * 0.74, wMid: halfW * 0.74, wBelt: halfW * 0.70, wRoof: halfW * 0.44, arch: false },
      { z: -len * 0.16, yBot: roofY - 0.02, yShoulder: roofY - 0.01, yBelt: roofY + 0.01, yRoof: roofY + 0.03, wBot: halfW * 0.74, wMid: halfW * 0.74, wBelt: halfW * 0.70, wRoof: halfW * 0.44, arch: false },
      { z: -len * 0.25, yBot: roofY - 0.04, yShoulder: roofY - 0.03, yBelt: roofY - 0.02, yRoof: roofY - 0.01, wBot: halfW * 0.70, wMid: halfW * 0.70, wBelt: halfW * 0.66, wRoof: halfW * 0.40, arch: false }
    ];
    group.add(this.buildLoftShell(roofStations, bodyMat));

    // Colunas A, B e C sólidas conectando a linha de cintura ao teto abobadado
    const pillarList = [
      [-halfW * 0.80, (beltY + roofY) / 2,  len * 0.11, -0.34, -0.22, 0.085, 0.085],
      [ halfW * 0.80, (beltY + roofY) / 2,  len * 0.11, -0.34,  0.22, 0.085, 0.085],
      [-halfW * 0.83, (beltY + roofY) / 2, -len * 0.06,  0.00, -0.20, 0.075, 0.085],
      [ halfW * 0.83, (beltY + roofY) / 2, -len * 0.06,  0.00,  0.20, 0.075, 0.085],
      [-halfW * 0.79, (beltY + roofY) / 2, -len * 0.26,  0.30, -0.22, 0.095, 0.18],
      [ halfW * 0.79, (beltY + roofY) / 2, -len * 0.26,  0.30,  0.22, 0.095, 0.18]
    ];
    pillarList.forEach(([px, py, pz, rx, rz, pw, pd]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(pw, (roofY - beltY) * 1.12, pd), bodyMat);
      p.position.set(px, py, pz);
      p.rotation.set(rx, 0, rz);
      group.add(p);
    });

    // Vidros e molduras das janelas laterais, para-brisa e vigia
    [-1, 1].forEach((side) => {
      const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.34, (roofY - beltY) * 0.90), glassMat);
      sideWin.position.set(side * (halfW * 0.83), (beltY + roofY) / 2, -len * 0.075);
      sideWin.rotation.y = side * (Math.PI / 2);
      sideWin.rotation.z = -side * 0.20;
      group.add(sideWin);

      // Aletas da coluna C
      for (let v = 0; v < 5; v++) {
        const vent = addBox(0.02, 0.014, 0.085, side * (halfW * 0.83), beltY + 0.16 + v * 0.052, -len * 0.25 - v * 0.016, trimDarkMat);
        vent.rotation.z = side * 0.22;
      }

      // Retrovisor angular e maçaneta cromada na lateral
      addBox(0.11, 0.075, 0.055, side * (halfW * 1.05), beltY + 0.06, len * 0.07, chromeMat);
      addBox(0.025, 0.032, 0.08, side * (halfW * 0.98), beltY - 0.06, -len * 0.05, chromeMat);
    });

    const ws = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.72, (roofY - beltY) * 1.05), glassMat);
    ws.position.set(0, (beltY + roofY) / 2, len * 0.11);
    ws.rotation.x = -0.34;
    group.add(ws);

    const rw = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.70, (roofY - beltY) * 1.02), glassMat);
    rw.position.set(0, (beltY + roofY) / 2, -len * 0.26);
    rw.rotation.x = Math.PI + 0.30;
    group.add(rw);

    // 5. Interior caramelo visível pela cabine (painel, volante e bancos)
    addBox(wid * 0.76, 0.16, 0.24, 0, beltY - 0.05, len * 0.11, interiorMat);
    const steer = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 12), trimDarkMat);
    steer.position.set(wid * 0.20, beltY + 0.04, len * 0.04);
    steer.rotation.x = 0.52;
    group.add(steer);

    [-wid * 0.20, wid * 0.20].forEach((sx) => {
      addBox(0.40, 0.10, 0.40, sx, 0.42, -0.01, interiorMat);
      const back = addBox(0.38, 0.44, 0.09, sx, 0.63, -0.19, interiorMat);
      back.rotation.x = -0.14;
    });
    addBox(wid * 0.72, 0.11, 0.38, 0, 0.42, -len * 0.18, interiorMat);
    addBox(wid * 0.72, 0.42, 0.09, 0, 0.62, -len * 0.24, interiorMat);

    // 6. Quatro Rodas low-poly facetadas com aro prateado fundo e calota cromada
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.85, flatShading: true });
    [
      [ halfW * 0.88, 0.28, fZ],
      [-halfW * 0.88, 0.28, fZ],
      [ halfW * 0.88, 0.28, rZ],
      [-halfW * 0.88, 0.28, rZ]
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
    return `// Malha Poligonal Contínua - Criador 3D IA\n` +
      `const modelSpec = ${JSON.stringify(spec, null, 2)};\n` +
      `const customModel = window.MeshBuilder.buildFromSpec(modelSpec);\n` +
      `scene.add(customModel);`;
  }
};
  
