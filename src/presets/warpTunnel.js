/**
 * Preset 3: Celestial Warp Tunnel
 * Flying through 12 rotating octagonal neon portal rings with orbiting crystal prisms,
 * expanding sub-bass shockwave halo, and stereo L/R spark streams.
 */

import * as THREE from 'three';

function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

export const warpTunnelPreset = {
  id: 'warp-tunnel',
  name: 'Celestial Warp Tunnel',
  description: 'Rotating octagonal neon portals, orbiting crystal shards, sub-bass shockwave halo, and stereo warp streaks.',
  defaultTheme: {
    accent: '#00e5ff',
    accent2: '#c060ff',
    bg: '#050714',
    bloomStrength: 0.48,
    cameraEnergy: 1.0,
  },
  inputs: [
    { id: 'kick', label: 'Portal Surge & Shockwave', kind: 'scalar', roleHint: 'kick' },
    { id: 'snare', label: 'Crystal Flare', kind: 'scalar', roleHint: 'snare' },
    { id: 'bass', label: 'Tunnel Speed Boost', kind: 'scalar', roleHint: 'low' },
    { id: 'leadNotes', label: 'Core Beacon Pulse', kind: 'notes', roleHint: 'lead' },
    { id: 'chordNotes', label: 'Crystal Shimmer', kind: 'notes', roleHint: 'chords' },
    { id: 'driveL', label: 'Left Warp Streaks', kind: 'scalar', roleHint: 'audioL', defaultWire: { gate: 0.1 } },
    { id: 'driveR', label: 'Right Warp Streaks', kind: 'scalar', roleHint: 'audioR', defaultWire: { gate: 0.1 } },
    { id: 'modCurve', label: 'Tunnel Twist & Roll', kind: 'scalar', roleHint: 'curve' },
  ],
  create({ scene, camera, theme }) {
    const root = new THREE.Group();
    scene.add(root);
    scene.fog = new THREE.FogExp2(theme.bg, 0.012);

    const colA = new THREE.Color(theme.accent);
    const colB = new THREE.Color(theme.accent2);

    const hemi = new THREE.HemisphereLight('#aaddff', '#16092e', 0.5);
    const light = new THREE.PointLight('#ffffff', 25, 90, 1.5);
    light.position.set(0, 0, -18);
    root.add(hemi, light);

    // 1) 12 Rotating Octagonal Portal Rings
    const portalCount = 12;
    const spacing = 8.5;
    const totalSpan = portalCount * spacing;
    const outerGeo = new THREE.TorusGeometry(6.2, 0.19, 8, 8);
    const innerGeo = new THREE.TorusGeometry(5.6, 0.06, 6, 8);
    const portals = [];

    for (let i = 0; i < portalCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? colA.clone() : colB.clone(),
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const g = new THREE.Group();
      g.add(new THREE.Mesh(outerGeo, mat), new THREE.Mesh(innerGeo, innerMat));
      const z0 = -i * spacing;
      g.position.set(0, 0, z0);
      root.add(g);
      portals.push({ group: g, mat, innerMat, z0, idx: i });
    }

    // 2) 28 Orbiting Crystal Prisms
    const crystalGeo = new THREE.OctahedronGeometry(0.62, 0);
    const cMatA = new THREE.MeshStandardMaterial({
      color: colA.clone(),
      emissive: colA.clone(),
      emissiveIntensity: 0.8,
      metalness: 0.5,
      roughness: 0.18,
    });
    const cMatB = new THREE.MeshStandardMaterial({
      color: colB.clone(),
      emissive: colB.clone(),
      emissiveIntensity: 0.8,
      metalness: 0.5,
      roughness: 0.18,
    });
    const crystals = [];
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(crystalGeo, i % 2 === 0 ? cMatA : cMatB);
      const ang = (i / 28) * Math.PI * 2 * 3;
      const rad = 7.4 + (i % 4) * 1.1;
      const z0 = -((i / 28) * totalSpan);
      mesh.scale.set(0.7, 1.8, 0.7);
      root.add(mesh);
      crystals.push({ mesh, ang, rad, z0, idx: i });
    }

    // 3) Expanding Sub-Bass Shockwave Halo
    const shockMat = new THREE.MeshBasicMaterial({
      color: colA.clone(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shock = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.15, 48), shockMat);
    shock.position.set(0, 0, -14);
    root.add(shock);

    // 4) Stereo L/R Starfield Warp Streaks (soft radial glowing orbs)
    const dotCanvas = document.createElement('canvas');
    dotCanvas.width = 64;
    dotCanvas.height = 64;
    const dCtx = dotCanvas.getContext('2d');
    const dGrad = dCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    dGrad.addColorStop(0, 'rgba(255,255,255,1)');
    dGrad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    dGrad.addColorStop(1, 'rgba(255,255,255,0)');
    dCtx.fillStyle = dGrad;
    dCtx.fillRect(0, 0, 64, 64);
    const dotTex = new THREE.CanvasTexture(dotCanvas);

    const streakCount = 120;
    const makeStreakSide = (sideSign, col) => {
      const pos = new Float32Array(streakCount * 3);
      const seeds = [];
      for (let i = 0; i < streakCount; i++) {
        const s1 = Math.sin(i * 19.19 + sideSign) * 43758.5453;
        const s2 = Math.sin(i * 41.73 - sideSign) * 19384.2341;
        const r1 = s1 - Math.floor(s1);
        const r2 = s2 - Math.floor(s2);
        seeds.push({
          x: sideSign * (2.6 + r1 * 5.8),
          y: (r2 - 0.5) * 8.5,
          z0: -((i / streakCount) * totalSpan),
        });
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: col.clone(),
        map: dotTex,
        size: 0.52,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      root.add(pts);
      return { pts, geo, pos, mat, seeds };
    };
    const streakL = makeStreakSide(-1, colA);
    const streakR = makeStreakSide(1, colB);

    function setTheme(next) {
      colA.set(next.accent);
      colB.set(next.accent2);
      scene.fog.color.set(next.bg);
      cMatA.color.copy(colA);
      cMatA.emissive.copy(colA);
      cMatB.color.copy(colB);
      cMatB.emissive.copy(colB);
      shockMat.color.copy(colA);
      streakL.mat.color.copy(colA);
      streakR.mat.color.copy(colB);
      for (const p of portals) p.mat.color.copy(p.idx % 2 === 0 ? colA : colB);
    }

    function update(t, { values, notes, theme: curTheme }) {
      const kick = values.kick || 0;
      const snare = values.snare || 0;
      const bass = values.bass || 0;
      const driveL = values.driveL || 0;
      const driveR = values.driveR || 0;
      const modCurve = values.modCurve || 0;
      const leadActive = (notes.leadNotes || []).length > 0 ? 1 : 0;
      const chordActive = (notes.chordNotes || []).length > 0 ? 1 : 0;
      const camEnergy = curTheme?.cameraEnergy ?? 1.0;

      const scrollZ = t * (16 + bass * 4.5);
      for (let i = 0; i < portals.length; i++) {
        const p = portals[i];
        const z = (((p.z0 + scrollZ) % totalSpan) + totalSpan) % totalSpan - totalSpan + 10;
        p.group.position.z = z;
        p.group.rotation.z =
          (t * 0.35 + modCurve * 1.4) * (p.idx % 2 === 0 ? 1 : -1) + p.idx * 0.25;
        p.group.scale.setScalar(1 + kick * 0.14);
        const prox = Math.max(0, 1 - Math.abs(z) / totalSpan);
        p.mat.opacity = 0.22 + prox * 0.65 + kick * 0.22;
        p.innerMat.opacity = 0.12 + prox * 0.4 + leadActive * 0.32;
      }

      cMatA.emissiveIntensity = 0.55 + snare * 1.2 + chordActive * 0.65;
      cMatB.emissiveIntensity = 0.55 + snare * 1.2 + leadActive * 0.65;
      for (let i = 0; i < crystals.length; i++) {
        const cr = crystals[i];
        const z = (((cr.z0 + scrollZ * 0.85) % totalSpan) + totalSpan) % totalSpan - totalSpan + 10;
        const a = cr.ang + t * 0.35 + modCurve * 0.8;
        cr.mesh.position.set(Math.cos(a) * cr.rad, Math.sin(a) * cr.rad, z);
        cr.mesh.rotation.set(t * 0.8 + cr.idx, t * 1.1, 0);
      }

      shock.scale.setScalar(1 + (1 - kick) * 4.2);
      shockMat.opacity = kick * 0.72;

      const updateStreak = (st, drive) => {
        for (let i = 0; i < st.seeds.length; i++) {
          const sd = st.seeds[i];
          const z = (((sd.z0 + scrollZ * 1.45) % totalSpan) + totalSpan) % totalSpan - totalSpan + 10;
          st.pos[i * 3] = sd.x;
          st.pos[i * 3 + 1] = sd.y;
          st.pos[i * 3 + 2] = z;
        }
        st.geo.attributes.position.needsUpdate = true;
        st.mat.opacity = 0.28 + drive * 0.7;
        st.mat.size = 0.26 + drive * 0.4;
      };
      updateStreak(streakL, driveL);
      updateStreak(streakR, driveR);

      camera.position.set(
        Math.sin(t * 0.45) * 1.1 * camEnergy,
        Math.cos(t * 0.35) * 0.8 * camEnergy,
        12 - kick * 0.9 * camEnergy
      );
      camera.lookAt(Math.sin(t * 0.25) * 0.6, Math.cos(t * 0.22) * 0.4, -28);
      camera.rotation.z = (Math.sin(t * 0.3) * 0.12 + modCurve * 0.25) * camEnergy;
    }

    function dispose() {
      dotTex.dispose();
      disposeObject(root);
      scene.remove(root);
    }

    return { setTheme, update, dispose };
  },
};
