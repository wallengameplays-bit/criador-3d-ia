window.MeshBuilder = {
  buildFromSpec: function (spec) {
    const group = new THREE.Group();
    group.name = spec.name || 'Modelo3DIA';
    group.userData.animParts = [];

    const toHex = (c, fallback) => {
      if (!c) return fallback;
      return parseInt(String(c).replace('#', '0x'), 16) || fallback;
    };

    const primaryMat = new THREE.MeshLambertMaterial({ color: toHex(spec.primaryColor, 0x166534) });
    const secondaryMat = new THREE.MeshLambertMaterial({ color: toHex(spec.secondaryColor, 0xc27849) });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const chromeMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.4, side: THREE.DoubleSide });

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

      addBox(group, w + 2.4, 0.25, d + 2.4, 0, 0.125, 0, secondaryMat);
      addBox(group, w, 0.15, d, 0, 0.30, 0, darkMat);

      // Paredes externas baixas (estilo planta baixa 3D para visualizar cômodos)
      addBox(group, w, h, 0.22, 0, 0.3 + h / 2, -d / 2, primaryMat);
      addBox(group, 0.22, h, d, -w / 2, 0.3 + h / 2, 0, primaryMat);
      addBox(group, 0.22, h, d, w / 2, 0.3 + h / 2, 0, primaryMat);

      // Divisórias internas dos cômodos identificadas nas fotos/planta
      for (let i = 1; i < rooms; i++) {
        const rx = -w / 2 + (w / rooms) * i;
        addBox(group, 0.16, h * 0.85, d * 0.72, rx, 0.3 + (h * 0.85) / 2, -d * 0.12, primaryMat);
      }

      // Telhado articulado (levanta ao clicar em Abrir/Fechar Partes para ver os cômodos)
      const roofPivot = new THREE.Group();
      roofPivot.position.set(0, 0.3 + h, -d / 2);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.0, 4), new THREE.MeshLambertMaterial({ color: 0xb45309 }));
      roof.position.set(0, 1.0, d / 2);
      roof.rotation.y = Math.PI / 4;
      roofPivot.add(roof);
      group.add(roofPivot);
      group.userData.animParts.push({ pivot: roofPivot, axis: 'x', openAngle: -0.75 });

    } else if (spec.type === 'prop') {
      const parts = spec.parts || [{ w: 1, h: 1, d: 1, x: 0, y: 0.5, z: 0, role: 'primary' }];
      parts.forEach((p) => {
        const mat = p.role === 'secondary' ? secondaryMat : (p.role === 'chrome' ? chromeMat : primaryMat);
        addBox(group, p.w || 0.8, p.h || 0.8, p.d || 0.8, p.x || 0, p.y || 0.4, p.z || 0, mat);
      });

    } else {
      // Veículo completo (carroceria, cabine, painel, bancos, portas, capô e 4 rodas)
      const len = spec.length || 3.9;
      const wid = spec.width || 1.66;
      const cabH = spec.cabinHeight || 0.86;
      const headlights = spec.headlights || 4;

      addBox(group, wid - 0.12, 0.08, len - 0.3, 0, 0.30, 0, darkMat);
      addBox(group, wid, 0.34, len * 0.34, 0, 0.52, len * 0.31, primaryMat);
      addBox(group, wid, 0.34, len * 0.26, 0, 0.52, -len * 0.35, primaryMat);

      // Para-choques cromados
      addBox(group, wid + 0.10, 0.12, 0.14, 0, 0.36, len * 0.50, chromeMat);
      addBox(group, wid + 0.10, 0.12, 0.14, 0, 0.36, -len * 0.50, chromeMat);

      // Faróis (2 ou 4 conforme as fotos)
      const hxList = headlights === 2 ? [-wid * 0.34, wid * 0.34] : [-wid * 0.38, -wid * 0.24, wid * 0.24, wid * 0.38];
      hxList.forEach((hx) => {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12), chromeMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(hx, 0.55, len * 0.49);
        group.add(lamp);
      });

      // Teto e vidros da cabine
      addBox(group, wid * 0.74, 0.07, len * 0.34, 0, 0.69 + cabH, -0.08, primaryMat);
      const ws = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.78, cabH), glassMat);
      ws.position.set(0, 0.69 + cabH / 2, len * 0.13);
      ws.rotation.x = -0.28;
      group.add(ws);

      // Interior: Painel, Volante e Bancos (com cor extraída das fotos internas!)
      addBox(group, wid * 0.86, 0.22, 0.30, 0, 0.68, len * 0.14, darkMat);
      const steer = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 16), chromeMat);
      steer.position.set(wid * 0.23, 0.76, len * 0.06);
      steer.rotation.x = 0.5;
      group.add(steer);

      [-wid * 0.23, wid * 0.23].forEach((sx) => {
        addBox(group, 0.44, 0.12, 0.44, sx, 0.40, -0.02, secondaryMat);
        addBox(group, 0.42, 0.50, 0.11, sx, 0.66, -0.22, secondaryMat);
      });

      // Portas articuladas
      [-1, 1].forEach((side) => {
        const doorPivot = new THREE.Group();
        doorPivot.position.set(side * (wid / 2), 0.54, len * 0.14);
        addBox(doorPivot, 0.06, 0.32, len * 0.24, 0, 0, -len * 0.12, primaryMat);
        group.add(doorPivot);
        group.userData.animParts.push({ pivot: doorPivot, axis: 'y', openAngle: -side * 1.05 });
      });

      // 4 Rodas
      const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
      [
        [wid * 0.46, 0.26, len * 0.33], [-wid * 0.46, 0.26, len * 0.33],
        [wid * 0.46, 0.26, -len * 0.33], [-wid * 0.46, 0.26, -len * 0.33]
      ].forEach(([wx, wy, wz]) => {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 16), tireMat);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(wx, wy, wz);
        group.add(tire);
      });
    }

    return group;
  },

  toThreeJSCode: function (spec) {
    return `// Modelo gerado pelo Criador 3D IA - Vivendo e Conquistando\n` +
      `const modelSpec = ${JSON.stringify(spec, null, 2)};\n` +
      `const customModel = window.MeshBuilder.buildFromSpec(modelSpec);\n` +
      `scene.add(customModel);`;
  }
};
             
