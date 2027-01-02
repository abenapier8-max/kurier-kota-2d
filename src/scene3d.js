// Babak 3D satu pekarangan (Three.js) — hub + rider + parcel
import * as THREE from '../vendor/three.module.js';
import { CFG, BRAND } from './data.js';

const TAU = Math.PI * 2;

function makeSignTexture(text, bg = '#1f9d55', fg = '#eafff0') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 0, c.width, 14);
  g.fillStyle = fg;
  g.font = 'bold 62px "Segoe UI",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export class Yard3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1220);
    this.scene.fog = new THREE.Fog(0x0a1220, 36, 82);

    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 220);
    this.camBase = new THREE.Vector3(13.5, 12.5, 18);
    this.camTarget = new THREE.Vector3(0, 1.5, 2.2);
    this.zoom = 1;
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camTarget);

    this.actors = new Map();     // riderId -> { group, rider, bike }
    this.actorsGroup = new THREE.Group();
    this.scene.add(this.actorsGroup);

    this.buildLights();
    this.buildGround();
    this.buildHub();
    this.buildYard();
    this.buildGate();
    this.buildRoad();
    this.buildRain();
    this.buildParcels();
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0x3a3020, 1.1);
    this.scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0x556688, 0.85);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xfff2d0, 2.6);
    this.sun.position.set(14, 20, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 70;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun);
    this.sun.target.position.set(0, 1, 0);
    this.scene.add(this.sun.target);

    this.lampLights = [];
    for (const [x, z] of [[6.5, 4], [-8.5, 4]]) {
      const p = new THREE.PointLight(0xffc06a, 40, 26, 2);
      p.position.set(x, 5.8, z);
      this.scene.add(p);
      this.lampLights.push(p);
    }
  }

  buildGround() {
    const grass = new THREE.MeshStandardMaterial({ color: 0x1d3324, roughness: 1 });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), grass);
    g.rotation.x = -Math.PI / 2;
    g.position.y = -0.35;
    g.receiveShadow = true;
    this.scene.add(g);

    const yard = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.5, 22),
      new THREE.MeshStandardMaterial({ color: 0x3a4352, roughness: 0.95 })
    );
    yard.position.set(0, -0.05, 0.5);
    yard.receiveShadow = true;
    this.scene.add(yard);

    const lineMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c0, roughness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 3.2), lineMat);
      l.position.set(-8.3 + i * 3.4, 0.21, 6.4);
      this.scene.add(l);
    }
  }

  buildHub() {
    const wall = new THREE.MeshStandardMaterial({ color: 0x2e3a4c, roughness: 0.85 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x1f9d55, roughness: 0.6 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1a2b3b, roughness: 0.2, metalness: 0.5, emissive: 0xffb85c, emissiveIntensity: 0.22 });

    const hub = new THREE.Group();
    hub.position.set(-9, 0, -6.5);
    this.scene.add(hub);

    hub.add(box(12, 6.4, 8.4, wall, 0, 3.2, 0));
    hub.add(box(12.8, 0.4, 9.2, new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.8 }), 0, 6.6, 0));
    hub.add(box(12.05, 0.5, 8.45, trim, 0, 5.4, 0));
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 0.12), glass);
      w.position.set(-4.2 + i * 2.8, 3.2, 4.22);
      hub.add(w);
    }
    hub.add(box(2.2, 2.8, 0.14, new THREE.MeshStandardMaterial({ color: 0x121a24, roughness: 0.6 }), 0.2, 1.4, 4.24));

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 2.25),
      new THREE.MeshStandardMaterial({ map: makeSignTexture(BRAND.toUpperCase()), roughness: 0.5, emissive: 0x0a3a1e, emissiveIntensity: 0.5 })
    );
    sign.position.set(0, 6.95, 4.26);
    hub.add(sign);
    hub.add(box(9.2, 2.45, 0.2, trim, 0, 6.95, 4.12));

    const aw = box(5.2, 0.14, 2.2, trim, 0.2, 3.3, 5.2);
    aw.rotation.x = 0.14;
    hub.add(aw);
    for (const x of [-2.2, 2.6]) hub.add(box(0.16, 3.2, 0.16, trim, x, 1.6, 6.2));

    this.hubDoor = new THREE.Vector3(-8.8, 0, -1.2);
  }

  buildYard() {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.8 });
    this.scene.add(box(5.4, 0.22, 2.6, wood, -1, 1.0, -1.5));
    for (const [x, z] of [[-3.4, -2.5], [1.4, -2.5], [-3.4, -0.5], [1.4, -0.5]]) {
      this.scene.add(box(0.16, 1.0, 0.16, wood, x, 0.5, z));
    }

    const rackMat = new THREE.MeshStandardMaterial({ color: 0x2a3446, roughness: 0.8, metalness: 0.2 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xb98a52, roughness: 0.9 });
    for (let s = 0; s < 2; s++) {
      const rack = new THREE.Group();
      rack.position.set(4.5 + s * 4.2, 0, -5.5);
      this.scene.add(rack);
      for (const x of [-1.2, 1.2]) for (const z of [-0.8, 0.8]) rack.add(box(0.14, 3.2, 0.14, rackMat, x, 1.6, z));
      for (let lv = 0; lv < 3; lv++) rack.add(box(2.8, 0.12, 1.9, rackMat, 0, 0.8 + lv * 1.05, 0));
      for (let lv = 0; lv < 3; lv++) {
        for (let k = 0; k < 2; k++) {
          rack.add(box(0.7 + (lv + k) % 3 * 0.15, 0.5, 0.65, boxMat, -0.6 + k * 1.15, 1.12 + lv * 1.05, 0.2 * ((lv + k) % 2)));
        }
      }
    }

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a5566, roughness: 0.6, metalness: 0.4 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe9b0, emissive: 0xffc46b, emissiveIntensity: 2.2 });
    for (const [x, z] of [[6.5, 4], [-8.5, 4]]) {
      this.scene.add(box(0.14, 6, 0.14, poleMat, x, 3, z));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), bulbMat);
      bulb.position.set(x, 6.05, z);
      this.scene.add(bulb);
    }

    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x2c3644, roughness: 0.9 });
    for (const sx of [-15, 15]) {
      for (let i = 0; i < 8; i++) this.scene.add(box(0.16, 1.5, 0.16, fenceMat, sx, 0.75, -9 + i * 2.6));
      this.scene.add(box(0.1, 0.12, 19, fenceMat, sx, 1.4, 0.5));
    }

    // bangku rider (rider cuti)
    this.scene.add(box(3, 0.5, 0.9, new THREE.MeshStandardMaterial({ color: 0x3f4a5c, roughness: 0.9 }), 10.5, 0.5, 3.6));
  }

  buildGate() {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x2b3a4b, roughness: 0.7, metalness: 0.3 });
    const green = new THREE.MeshStandardMaterial({ color: 0x1f9d55, roughness: 0.55 });
    for (const x of [-3.6, 3.6]) {
      this.scene.add(box(0.5, 3.4, 0.5, postMat, x, 1.7, 9.4));
      this.scene.add(box(0.62, 0.5, 0.62, green, x, 3.5, 9.4));
    }
    this.scene.add(box(7.6, 0.55, 0.6, postMat, 0, 3.85, 9.4));
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 1.05),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('GERBANG KELUAR', '#12202c', '#7dffb0'), roughness: 0.6, emissive: 0x0a2a18, emissiveIntensity: 0.4 })
    );
    label.position.set(0, 4.55, 9.72);
    this.scene.add(label);
  }

  buildRoad() {
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(60, 0.3, 9),
      new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.95 })
    );
    road.position.set(0, -0.15, 14.6);
    road.receiveShadow = true;
    this.scene.add(road);

    const dashMat = new THREE.MeshStandardMaterial({ color: 0xd8b13a, roughness: 0.8 });
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.2), dashMat);
      d.position.set(-26 + i * 4, 0.02, 14.6);
      this.scene.add(d);
    }
  }

  buildRain() {
    const N = 900;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 22;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xaad4ff, size: 0.16, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  buildParcels() {
    this.parcelMeshes = [];
    const mat = new THREE.MeshStandardMaterial({ color: 0xc08a45, roughness: 0.9 });
    const tape = new THREE.MeshStandardMaterial({ color: 0xf0d9a8, roughness: 0.8 });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      g.add(box(0.62, 0.44, 0.5, mat));
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.1), tape);
      t.position.y = 0.22;
      g.add(t);
      g.position.set(-3.2 + (i % 7) * 0.78, 1.36 + Math.floor(i / 7) * 0.46, -1.5 + ((i * 37) % 3) * 0.32 - 0.3);
      g.rotation.y = ((i * 53) % 7 - 3) * 0.04;
      g.visible = false;
      this.scene.add(g);
      this.parcelMeshes.push(g);
    }
  }

  // ---------- RIDER: group = motor + rider berasingan ----------
  makeActor(rider) {
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9a06e, roughness: 0.8 });
    const shirt = new THREE.MeshStandardMaterial({ color: new THREE.Color(rider.color), roughness: 0.8 });
    const helmet = new THREE.MeshStandardMaterial({ color: 0x1f9d55, roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.8 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1f9d55, roughness: 0.5, metalness: 0.2 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.9 });

    const group = new THREE.Group();

    // ---- motor (di tempat sendiri, sentiasa menghala ke gerbang) ----
    const bike = new THREE.Group();
    bike.add(box(0.34, 0.4, 1.5, frameMat, 0, 0.62, 0));
    for (const z of [-0.62, 0.62]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 8, 16), wheelMat);
      w.position.set(0, 0.34, z);
      w.rotation.y = Math.PI / 2;
      w.castShadow = true;
      bike.add(w);
    }
    bike.add(box(0.62, 0.56, 0.58, new THREE.MeshStandardMaterial({ color: 0x8c6a2f, roughness: 0.9 }), 0, 1.08, -0.78));
    bike.add(box(0.3, 0.14, 0.55, dark, 0, 0.94, -0.2));
    bike.add(box(0.6, 0.06, 0.06, new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.7, roughness: 0.35 }), 0, 1.0, 0.52));
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff4c0, emissive: 0xffe9a0, emissiveIntensity: 1.4 }));
    hl.position.set(0, 0.86, 0.74);
    bike.add(hl);

    // ---- rider (badan sahaja) ----
    const body = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.56, 4, 8), shirt);
    torso.position.y = 0.95; torso.castShadow = true;
    body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), skin);
    head.position.y = 1.5; head.castShadow = true;
    body.add(head);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10, 0, TAU, 0, Math.PI * 0.55), helmet);
    helm.position.y = 1.55;
    body.add(helm);
    body.add(box(0.34, 0.56, 0.24, dark, 0, 0.42, 0));

    group.add(bike);
    group.add(body);
    this.actorsGroup.add(group);
    return { group, bike, rider: body, headlight: hl };
  }

  update(dt, game, t) {
    // parcel di meja
    const waiting = game.parcels.filter(p => p.status === 'waiting').length;
    for (let i = 0; i < this.parcelMeshes.length; i++) this.parcelMeshes[i].visible = i < waiting;

    // hujan
    this.rain.visible = game.rain > 0.05;
    if (this.rain.visible) {
      const arr = this.rain.geometry.attributes.position.array;
      for (let i = 0; i < arr.length / 3; i++) {
        arr[i * 3 + 1] -= (16 + (i % 5)) * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 20 + Math.random() * 4;
          arr[i * 3] = (Math.random() - 0.5) * 40;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 34;
        }
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }

    // lampu ikut malam
    const night = Math.min(1, game.time / CFG.DAY_SECONDS);
    this.hemi.intensity = 1.1 - night * 0.6;
    this.ambient.intensity = 0.85 - night * 0.4;
    this.sun.intensity = 2.6 - night * 1.8;
    for (const l of this.lampLights) l.intensity = 16 + night * 44;

    // banjir — paras air naik
    if (!this.water) {
      const w = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 34),
        new THREE.MeshStandardMaterial({ color: 0x2a5a7a, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.4 })
      );
      w.rotation.x = -Math.PI / 2;
      w.position.set(0, -0.3, 4);
      w.visible = false;
      this.scene.add(w);
      this.water = w;
    }
    const floodTarget = game.flood ? 0.75 : 0.0;
    this.water.visible = game.flood > 0.02 || this.water.position.y > -0.25;
    this.water.position.y += (floodTarget - 0.3 - this.water.position.y) * Math.min(1, dt * 0.6);
    if (this.water.position.y < -0.26) this.water.visible = false;

    for (const r of game.riders) {
      let a = this.actors.get(r.id);
      if (!a) { a = { ...this.makeActor(r), last: r.state, phase: 0 }; this.actors.set(r.id, a); }
      this.updateActor(a, r, dt, t);
    }
    for (const [id, a] of this.actors) {
      if (!game.riders.find(r => r.id === id)) {
        this.actorsGroup.remove(a.group);
        this.actors.delete(id);
      }
    }

    this.camera.position.set(
      this.camBase.x * this.zoom + Math.sin(t * 0.16) * 0.45,
      this.camBase.y * this.zoom,
      this.camBase.z * this.zoom + Math.cos(t * 0.13) * 0.35
    );
    this.camera.lookAt(this.camTarget);
  }

  updateActor(a, r, dt, t) {
    if (a.last !== r.state) { a.last = r.state; a.phase = 0; }
    a.phase += dt;

    const slotX = -6.8 + (r.slot % 4) * 3.4;
    const slotZ = 6.2;
    const doorX = -8.8, doorZ = -1.4;
    const gateX = 0, gateZ = 9.4;
    const roadX = 0, roadZ = 24;
    const g = a.group, bike = a.bike, body = a.rider;

    let bikePos = new THREE.Vector3(slotX, 0, slotZ);
    let bodyPos = new THREE.Vector3(slotX + 1.1, 0, slotZ - 0.3);
    let bikeYaw = 0;                       // menghala -Z (masuk)
    let bodyYaw = 0.4;
    let showBike = true, showBody = true, bodyOnBike = false;

    if (r.state === 'idle') {
      // berdiri di sebelah motor
    } else if (r.state === 'to-bike') {
      const p = Math.min(1, a.phase / Math.max(0.05, CFG.WALK_TIME));
      bodyPos.set(doorX + (slotX + 1.1 - doorX) * p, 0, doorZ + (slotZ - 0.3 - doorZ) * p);
      bodyYaw = Math.atan2(slotX + 1.1 - doorX, slotZ - 0.3 - doorZ);
      if (p > 0.8) bodyOnBike = true;
    } else if (r.state === 'away') {
      bodyOnBike = true;
      const durOut = CFG.RIDE_OUT + CFG.RIDE_BACK;
      const p = Math.min(1, a.phase / Math.max(0.4, durOut));
      if (p < 0.5) {
        const q = p / 0.5;
        bikePos.set(slotX + (gateX - slotX) * q, 0, slotZ + (gateZ - slotZ) * q);
        bikeYaw = Math.atan2(gateX - slotX, gateZ - slotZ);
      } else {
        const q = (p - 0.5) / 0.5;
        bikePos.set(gateX + (roadX - gateX) * q, 0, gateZ + (roadZ - gateZ) * q);
        bikeYaw = Math.atan2(roadX - gateX, roadZ - gateZ);
        if (q > 0.9) { showBike = false; showBody = false; }
      }
    } else if (r.state === 'back') {
      bodyOnBike = true;
      const p = Math.min(1, a.phase / Math.max(0.05, CFG.RIDE_BACK));
      if (p < 0.5) {
        const q = p / 0.5;
        bikePos.set(roadX + (gateX - roadX) * q, 0, roadZ + (gateZ - roadZ) * q);
        bikeYaw = Math.atan2(gateX - roadX, gateZ - roadZ);
      } else {
        const q = (p - 0.5) / 0.5;
        bikePos.set(gateX + (slotX - gateX) * q, 0, gateZ + (slotZ - gateZ) * q);
        bikeYaw = Math.atan2(slotX - gateX, slotZ - gateZ);
      }
    } else if (r.state === 'off') {
      // cuti — rider duduk di bangku
      bodyPos.set(10.5, 0, 3.4);
      bodyYaw = -Math.PI / 2;
    }

    // tetapkan — g kekal di origin, bike & body letak dalam koordinat tempatan
    bike.visible = showBike;
    body.visible = showBody;
    if (bodyOnBike) {
      body.position.set(bikePos.x, 0.55, bikePos.z);
      body.rotation.y = bikeYaw;
    } else {
      body.position.set(bodyPos.x, 0, bodyPos.z);
      body.rotation.y = bodyYaw;
    }
    bike.position.copy(bikePos);
    bike.rotation.y = bikeYaw;

    // skala kecil bila pergi jauh
    let scale = 1;
    if (r.state === 'away' || r.state === 'back') {
      const d = Math.hypot(bikePos.x - slotX, bikePos.z - slotZ);
      scale = Math.max(0.55, 1 - d * 0.012);
    }
    g.scale.setScalar(scale);
  }

  render() { this.renderer.render(this.scene, this.camera); }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.zoom = w < 900 ? 1.4 : 1;
  }
}
