window.MeshBuilder = {
  buildFromSpec: function (spec) {
    const group = new THREE.Group();
    group.name = spec.name || 'Modelo3DIA';
    group.userData.animParts = [];

    const toHex = (c, fallback) => {
      if (!c) return fallback;
      return parseInt(String(c).replace('#', '0x'), 16) || fallback;
    };

    const primaryMat = new THREE.MeshStandardMaterial({
      color: toHex(spec.primaryColor, 0x22a745),
      roughness: 0.42,
      metalness: 0.12
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: toHex(spec.secondaryColor, 0xc27849),
      roughness: 0.72
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
      roughness: 0.15,
      side: THREE.DoubleSide
    });

    const addBox = (parent, w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    // Cria bloco com quinas arredondadas (chanfradas)
    const addSmoothBox = (parent, w, h, d, x, y, z, mat, bevel = 0.045) => {
      const bw = Math.max(0.02, w - bevel * 2);
      const bh = Math.max(0.02, h - bevel * 2);
      const shape = new THREE.Shape();
      shape.moveTo(-bw / 2, -bh / 2);
      shape.lineTo(bw / 2, -bh / 2);
      shape.lineTo(bw / 2, bh / 2);
      shape.lineTo(-bw / 2, bh / 2);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.02, d - bevel * 2),
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: bevel,
        bevelThickness: bevel
      });
      geo.center();
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    if (spec.type === 'house') {
      const w = spec.width || 7.2;
      const d = spec.depth || 5.6;
      const h = spec.height || 3.0;
      const rooms = spec.rooms || 3;

      addSmoothBox(group, w + 2.4, 0.24, d + 2.4, 0, 0.12, 0, secondaryMat, 0.03);
      addBox(group, w, 0.14, d, 0, 0.28, 0, darkMat);

      addSmoothBox(group, w, h, 0.24, 0, 0.3 + h / 2, -d / 2, primaryMat, 0.03);
      addSmoothBox(group, 0.24, h, d, -w / 2, 0.3 + h / 2, 0, primaryMat, 0.03);
      addSmoothBox(group, 0.24, h, d, w / 2, 0.3 + h / 2, 0, primaryMat, 0.03);

      for (let i = 1; i < rooms; i++) {
        const rx = -w / 2 + (w / rooms) * i;
        addSmoothBox(group, 0.16, h * 0.85, d * 0.72, rx, 0.3 + (h * 0.85) / 2, -d * 0.12, primaryMat, 0.02);
      }

      const roofPivot = new THREE.Group();
      roofPivot.position.set(0, 0.3 + h, -d / 2);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.0, 4),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 })
      );
      roof.position.set(0, 1.0, d / 2);
      roof.rotation.y = Math.PI / 4;
      roofPivot.add(roof);
      group.add(roofPivot);
      group.userData.animParts.push({ pivot: roofPivot, axis: 'x', openAngle: -0.75 });

    } else if (spec.type === 'prop') {
      const parts = spec.parts || [{ w: 1, h: 1, d: 1, x: 0, y: 0.5, z: 0, role: 'primary' }];
      parts.forEach((p) => {
        const mat = p.role === 'secondary' ? secondaryMat : (p.role === 'chrome' ? chromeMat : primaryMat);
        addSmoothBox(group, p.w || 0.8, p.h || 0.8, p.d || 0.8, p.x || 0, p.y || 0.4, p.z || 0, mat, 0.035);
      });

    } else {
      // CARRO LOW-POLY ARREDONDADO / CARTOON (ESTILO CHEVETTE TUBARÃO)
      const len = spec.length || 3.85;
      const wid = spec.width || 1.66;
      const cabH = spec.cabinHeight || 0.82;
      const headlights = spec.headlights || 2;
      const halfL = len / 2;
      const fWheelZ = len * 0.32;
      const rWheelZ = -len * 0.32;

      // 1. Perfil lateral esculpido (carroceria fechada com caixas de roda arqueadas e bico inclinado)
      const bodyShape = new THREE.Shape();
      bodyShape.moveTo(-halfL + 0.06, 0.32);
      // Fundo até caixa de roda traseira
      bodyShape.lineTo(rWheelZ - 0.33, 0.32);
      bodyShape.absarc(rWheelZ, 0.32, 0.33, Math.PI, 0, true);
      // Entre-eixos
      bodyShape.lineTo(fWheelZ - 0.33, 0.32);
      bodyShape.absarc(fWheelZ, 0.32, 0.33, Math.PI, 0, true);
      // Frente com nariz inclinado (estilo Chevette Tubarão)
      bodyShape.lineTo(halfL - 0.04, 0.32);
      bodyShape.lineTo(halfL + 0.05, 0.56);
      bodyShape.lineTo(halfL - 0.05, 0.72);
      // Linha do capô, cabine e traseira caída
      bodyShape.lineTo(len * 0.16, 0.75);
      bodyShape.lineTo(-len * 0.24, 0.75);
      bodyShape.lineTo(-halfL + 0.04, 0.69);
      bodyShape.closePath();

      const sideShellGeo = new THREE.ExtrudeGeometry(bodyShape, {
        depth: wid - 0.12,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.055,
        bevelThickness: 0.06
      });
      // Girar perfil XY para o plano ZY do carro
      sideShellGeo.rotateY(Math.PI / 2);
      sideShellGeo.translate(-(wid - 0.12) / 2, 0, 0);
      const bodyShell = new THREE.Mesh(sideShellGeo, primaryMat);
      group.add(bodyShell);

      // Assoalho interno e para-lamas internos escuros (tampa qualquer vão nas rodas)
      addBox(group, wid - 0.24, 0.08, len - 0.35, 0, 0.34, 0, darkMat);
      addBox(group, wid - 0.22, 0.36, 0.74, 0, 0.50, fWheelZ, darkMat);
      addBox(group, wid - 0.22, 0.36, 0.74, 0, 0.50, rWheelZ, darkMat);

      // 2. Grade dianteira, faróis redondos e para-choques cromados chanfrados
      addSmoothBox(group, wid * 0.44, 0.16, 0.06, 0, 0.54, halfL + 0.04, darkMat, 0.015);
      addSmoothBox(group, wid * 0.48, 0.19, 0.04, 0, 0.54, halfL + 0.025, chromeMat, 0.015);

      const hxList = headlights === 4
        ? [-wid * 0.37, -wid * 0.25, wid * 0.25, wid * 0.37]
        : [-wid * 0.34, wid * 0.34];
      hxList.forEach((hx) => {
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.10, 0.07, 16), chromeMat);
        bezel.rotation.x = Math.PI / 2;
        bezel.position.set(hx, 0.55, halfL + 0.03);
        group.add(bezel);

        const lens = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16),
          new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
        );
        lens.rotation.x = Math.PI / 2;
        lens.position.set(hx, 0.55, halfL + 0.035);
        group.add(lens);
      });

      // Para-choques dianteiro e traseiro arredondados com batentes
      [-1, 1].forEach((dir) => {
        const bz = dir > 0 ? halfL + 0.10 : -halfL - 0.06;
        addSmoothBox(group, wid + 0.10, 0.11, 0.13, 0, 0.36, bz, chromeMat, 0.025);
        [-wid * 0.30, wid * 0.30].forEach((ox) => {
          addSmoothBox(group, 0.07, 0.19, 0.15, ox, 0.38, bz + dir * 0.01, chromeMat, 0.015);
        });
      });

      // Lanternas traseiras
      [-wid * 0.33, wid * 0.33].forEach((tx) => {
        addSmoothBox(
          group, 0.28, 0.10, 0.05, tx, 0.57, -halfL + 0.01,
          new THREE.MeshBasicMaterial({ color: 0xdc2626 }), 0.012
        );
      });
              // 3. Cabine arredondada, colunas inclinadas e vidros fechados
      const roofY = 0.74 + cabH;
      addSmoothBox(group, wid * 0.74, 0.09, len * 0.36, 0, roofY, -0.10, primaryMat, 0.035);

      const pillars = [
        [-wid * 0.38, 0.74 + cabH * 0.48,  len * 0.13, -0.34, -0.18],
        [ wid * 0.38, 0.74 + cabH * 0.48,  len * 0.13, -0.34,  0.18],
        [-wid * 0.40, 0.74 + cabH * 0.48, -0.08,        0.00, -0.16],
        [ wid * 0.40, 0.74 + cabH * 0.48, -0.08,        0.00,  0.16],
        [-wid * 0.38, 0.74 + cabH * 0.48, -len * 0.28,  0.30, -0.18],
        [ wid * 0.38, 0.74 + cabH * 0.48, -len * 0.28,  0.30,  0.18]
      ];
      pillars.forEach(([px, py, pz, rx, rz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, cabH * 1.06, 8), primaryMat);
        p.position.set(px, py, pz);
        p.rotation.set(rx, 0, rz);
        group.add(p);
      });

      // Para-brisa e vigia traseiro
      const ws = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.76, cabH * 1.04), glassMat);
      ws.position.set(0, 0.74 + cabH * 0.49, len * 0.135);
      ws.rotation.x = -0.34;
      group.add(ws);

      const rw = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.76, cabH * 1.02), glassMat);
      rw.position.set(0, 0.74 + cabH * 0.49, -len * 0.285);
      rw.rotation.x = Math.PI + 0.30;
      group.add(rw);

      // Vidros laterais fechados (dianteiro + quebra-vento + traseiro)
      [-1, 1].forEach((side) => {
        const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.38, cabH * 0.92), glassMat);
        sideWin.position.set(side * (wid * 0.41), 0.74 + cabH * 0.47, -0.08);
        sideWin.rotation.y = side * (Math.PI / 2);
        sideWin.rotation.z = -side * 0.15;
        group.add(sideWin);
      });

      // 4. Interior caramelo estofado (painel, volante, bancos dianteiros e traseiro)
      addSmoothBox(group, wid * 0.82, 0.20, 0.28, 0, 0.68, len * 0.14, secondaryMat, 0.03);
      addSmoothBox(group, wid * 0.28, 0.11, 0.06, wid * 0.22, 0.73, len * 0.09, darkMat, 0.015);

      const steer = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 10, 20), secondaryMat);
      steer.position.set(wid * 0.22, 0.76, len * 0.05);
      steer.rotation.x = 0.52;
      group.add(steer);

      // Bancos dianteiros com encosto chanfrado
      [-wid * 0.22, wid * 0.22].forEach((sx) => {
        addSmoothBox(group, 0.44, 0.12, 0.44, sx, 0.42, -0.01, secondaryMat, 0.03);
        const back = addSmoothBox(group, 0.42, 0.48, 0.11, sx, 0.66, -0.21, secondaryMat, 0.03);
        back.rotation.x = -0.14;
      });

      // Banco traseiro inteiriço
      addSmoothBox(group, wid * 0.78, 0.13, 0.42, 0, 0.42, -len * 0.19, secondaryMat, 0.03);
      addSmoothBox(group, wid * 0.78, 0.46, 0.11, 0, 0.65, -len * 0.26, secondaryMat, 0.03);

      // 5. Motor no cofre dianteiro e Estepe no porta-malas
      addSmoothBox(group, 0.34, 0.22, 0.44, 0, 0.52, fWheelZ, darkMat, 0.02);
      const airCleaner = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 16), chromeMat);
      airCleaner.position.set(0, 0.65, fWheelZ);
      group.add(airCleaner);
      addSmoothBox(group, 0.20, 0.16, 0.15, -wid * 0.26, 0.52, fWheelZ + 0.14, darkMat, 0.015);

      const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), darkMat);
      spareTire.position.set(0, 0.46, rWheelZ - 0.10);
      group.add(spareTire);

      // 6. Capô, Porta-Malas e Portas articuladas (abrem no botão Abrir/Fechar Partes)
      const hoodPivot = new THREE.Group();
      hoodPivot.position.set(0, 0.75, len * 0.17);
      addSmoothBox(hoodPivot, wid * 0.72, 0.045, len * 0.31, 0, 0.01, len * 0.155, primaryMat, 0.015);
      group.add(hoodPivot);
      group.userData.animParts.push({ pivot: hoodPivot, axis: 'x', openAngle: -0.78 });

      const trunkPivot = new THREE.Group();
      trunkPivot.position.set(0, 0.75, -len * 0.28);
      addSmoothBox(trunkPivot, wid * 0.72, 0.045, len * 0.20, 0, -0.01, -len * 0.10, primaryMat, 0.015);
      group.add(trunkPivot);
      group.userData.animParts.push({ pivot: trunkPivot, axis: 'x', openAngle: 0.82 });

      [-1, 1].forEach((side) => {
        const doorPivot = new THREE.Group();
        doorPivot.position.set(side * (wid * 0.49), 0.55, len * 0.14);
        addSmoothBox(doorPivot, 0.05, 0.34, len * 0.24, 0, 0, -len * 0.12, primaryMat, 0.015);
        const mirror = addSmoothBox(doorPivot, 0.11, 0.07, 0.05, side * 0.07, 0.20, -0.08, chromeMat, 0.012);
        group.add(doorPivot);
        group.userData.animParts.push({ pivot: doorPivot, axis: 'y', openAngle: -side * 1.05 });
      });

      // 7. Quatro Rodas com calota cromada e pneu arredondado
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
      [
        [ wid * 0.45, 0.27, fWheelZ],
        [-wid * 0.45, 0.27, fWheelZ],
        [ wid * 0.45, 0.27, rWheelZ],
        [-wid * 0.45, 0.27, rWheelZ]
      ].forEach(([wx, wy, wz]) => {
        const wheelGrp = new THREE.Group();
        wheelGrp.position.set(wx, wy, wz);

        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.18, 20), tireMat);
        tire.rotation.z = Math.PI / 2;
        wheelGrp.add(tire);

        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.19, 18), chromeMat);
        rim.rotation.z = Math.PI / 2;
        wheelGrp.add(rim);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), chromeMat);
        cap.scale.set(0.45, 1, 1);
        cap.position.x = wx > 0 ? 0.095 : -0.095;
        wheelGrp.add(cap);

        group.add(wheelGrp);
      });
    }

    return group;
  },

  toThreeJSCode: function (spec) {
    return `// Modelo Low-Poly Arredondado gerado pelo Criador 3D IA\n` +
      `const modelSpec = ${JSON.stringify(spec, null, 2)};\n` +
      `const customModel = window.MeshBuilder.buildFromSpec(modelSpec);\n` +
      `scene.add(customModel);`;
  }
};
                   
