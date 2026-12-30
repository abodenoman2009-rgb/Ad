import * as THREE from 'three';
import { BuildingDef, VehicleSpec } from './types';
import {
  SharedTextures,
  createLicensePlateTexture,
  createShopSignTexture,
  createYemeniFacadeTexture,
} from './textures';

export interface VehicleRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  leftSignalMat: THREE.MeshStandardMaterial;
  rightSignalMat: THREE.MeshStandardMaterial;
  steeringWheel: THREE.Group | null;
  dispose: () => void;
}

/** Build a multi-part 3D Yemeni vehicle facing -Z (North) when rotation.y = 0 */
export function buildVehicleMesh(
  spec: VehicleSpec,
  textures: SharedTextures,
  isSoftwareGl: boolean,
  isPlayer: boolean,
): VehicleRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Materials with realistic PBR roughness/metalness contrast
  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.bodyColor),
      roughness: 0.24,
      metalness: spec.category === 'sedan' ? 0.38 : 0.18,
      clearcoat: isSoftwareGl ? 0.35 : 0.9,
      clearcoatRoughness: 0.12,
    }),
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.accentColor),
      roughness: 0.36,
      metalness: 0.15,
    }),
  );

  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x222528,
      roughness: 0.78,
      metalness: 0.18,
    }),
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8dce0,
      roughness: 0.18,
      metalness: 0.92,
    }),
  );

  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16242c,
      roughness: 0.08,
      metalness: 0.35,
      transparent: isPlayer,
      opacity: isPlayer ? 0.55 : 0.92,
    }),
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1c1d,
      roughness: 0.92,
      metalness: 0.05,
    }),
  );

  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2c7cc,
      roughness: 0.26,
      metalness: 0.85,
    }),
  );

  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe4a0,
      emissiveIntensity: 0.4,
      roughness: 0.12,
      metalness: 0.1,
    }),
  );

  const brakeLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8f1a1a,
      emissive: 0xff2211,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    }),
  );

  const leftSignalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9c6514,
      emissive: 0xffaa11,
      emissiveIntensity: 0,
      roughness: 0.25,
    }),
  );

  const rightSignalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9c6514,
      emissive: 0xffaa11,
      emissiveIntensity: 0,
      roughness: 0.25,
    }),
  );

  const L = spec.length;
  const W = spec.width;
  const H = spec.height;
  const r = spec.wheelRadius;
  const groundClearance = r * 0.72;

  // Soft contact shadow directly under vehicle
  const shadowGeo = track(new THREE.PlaneGeometry(W * 1.38, L * 1.24));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.04;
  root.add(shadowMesh);

  // Lower chassis skirt
  const lowerH = spec.isMinibus ? 0.85 : H * 0.42;
  const lowerGeo = track(new THREE.BoxGeometry(W, lowerH, L));
  const lowerMesh = new THREE.Mesh(lowerGeo, paintMat);
  lowerMesh.position.y = groundClearance + lowerH * 0.5;
  lowerMesh.castShadow = !isSoftwareGl;
  lowerMesh.receiveShadow = !isSoftwareGl;
  bodyTilt.add(lowerMesh);

  // Accent side stripe (Hilux red stripe, Taxi white stripe, Dabbab navy stripe)
  const stripeGeo = track(new THREE.BoxGeometry(W + 0.03, 0.14, L * 0.92));
  const stripeMesh = new THREE.Mesh(stripeGeo, accentMat);
  stripeMesh.position.y = groundClearance + lowerH * 0.58;
  bodyTilt.add(stripeMesh);

  // Upper cabin tailored per vehicle category
  let cabinCenterZ = 0.12;
  let cabinLen = L * 0.54;
  let cabinH = H - (groundClearance + lowerH);
  let cabinTopY = groundClearance + lowerH + cabinH;

  if (spec.isMinibus) {
    cabinLen = L * 0.94;
    cabinCenterZ = 0.05;
    cabinH = 0.92;
  } else if (spec.hasFlatbed) {
    cabinLen = L * 0.42;
    cabinCenterZ = -0.35;
    cabinH = 0.68;
    // Open flatbed walls & dark bed liner
    const bedY = groundClearance + lowerH + 0.16;
    const bedLinerGeo = track(new THREE.BoxGeometry(W - 0.18, 0.12, L * 0.42));
    const bedLiner = new THREE.Mesh(bedLinerGeo, darkTrimMat);
    bedLiner.position.set(0, groundClearance + lowerH - 0.02, L * 0.28);
    bodyTilt.add(bedLiner);

    const sideWallGeo = track(new THREE.BoxGeometry(0.11, 0.34, L * 0.44));
    for (const sx of [-1, 1]) {
      const sw = new THREE.Mesh(sideWallGeo, paintMat);
      sw.position.set(sx * (W * 0.5 - 0.06), bedY, L * 0.27);
      bodyTilt.add(sw);
    }
    const tailGeo = track(new THREE.BoxGeometry(W - 0.02, 0.34, 0.11));
    const tailGate = new THREE.Mesh(tailGeo, paintMat);
    tailGate.position.set(0, bedY, L * 0.49);
    bodyTilt.add(tailGate);

    // Rollbar behind Hilux cab
    const rollBarGeo = track(new THREE.BoxGeometry(W * 0.86, 0.62, 0.09));
    const rollBarMat = chromeMat;
    const rollBar = new THREE.Mesh(rollBarGeo, rollBarMat);
    rollBar.position.set(0, groundClearance + lowerH + 0.34, 0.68);
    bodyTilt.add(rollBar);
  } else if (spec.category === 'suv') {
    cabinLen = L * 0.66;
    cabinCenterZ = 0.46;
    cabinH = 0.72;
  }
  cabinTopY = groundClearance + lowerH + cabinH;

  // Cabin structural roof + pillars
  const roofGeo = track(new THREE.BoxGeometry(W * 0.9, 0.11, cabinLen));
  const roof = new THREE.Mesh(roofGeo, paintMat);
  roof.position.set(0, cabinTopY - 0.05, cabinCenterZ);
  roof.castShadow = !isSoftwareGl;
  bodyTilt.add(roof);

  // Glass greenhouse block inside cabin (slightly inset so roof overhangs cleanly)
  const glassGeo = track(new THREE.BoxGeometry(W * 0.86, cabinH - 0.09, cabinLen * 0.96));
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.set(0, groundClearance + lowerH + (cabinH - 0.09) * 0.5, cabinCenterZ);
  bodyTilt.add(glass);

  // Corner pillars around greenhouse
  const pillarGeo = track(new THREE.BoxGeometry(0.11, cabinH, 0.12));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, paintMat);
      p.position.set(
        sx * (W * 0.42),
        groundClearance + lowerH + cabinH * 0.5,
        cabinCenterZ + sz * (cabinLen * 0.46),
      );
      bodyTilt.add(p);
    }
  }

  // Front & Rear bumpers
  const bumperGeo = track(new THREE.BoxGeometry(W * 1.02, 0.24, 0.26));
  const frontBumper = new THREE.Mesh(bumperGeo, spec.category === 'suv' ? darkTrimMat : paintMat);
  frontBumper.position.set(0, groundClearance + 0.14, -L * 0.5 - 0.02);
  bodyTilt.add(frontBumper);
  const rearBumper = new THREE.Mesh(bumperGeo, spec.category === 'suv' ? darkTrimMat : paintMat);
  rearBumper.position.set(0, groundClearance + 0.16, L * 0.5 + 0.02);
  bodyTilt.add(rearBumper);

  // Chrome Front Grille
  const grilleGeo = track(new THREE.BoxGeometry(W * 0.52, 0.26, 0.08));
  const grille = new THREE.Mesh(grilleGeo, chromeMat);
  grille.position.set(0, groundClearance + lowerH * 0.66, -L * 0.5 - 0.01);
  bodyTilt.add(grille);

  // Headlights (front = -Z)
  const hlGeo = track(new THREE.BoxGeometry(0.36, 0.18, 0.09));
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(sx * (W * 0.35), groundClearance + lowerH * 0.68, -L * 0.5 - 0.01);
    bodyTilt.add(hl);
  }

  // Brake / Tail Lights (rear = +Z)
  const tlGeo = track(new THREE.BoxGeometry(0.38, 0.17, 0.09));
  for (const sx of [-1, 1]) {
    const tl = new THREE.Mesh(tlGeo, brakeLightMat);
    tl.position.set(sx * (W * 0.34), groundClearance + lowerH * 0.68, L * 0.5 + 0.01);
    bodyTilt.add(tl);
  }

  // Turn Signals (amber front & rear corners)
  const sigGeo = track(new THREE.BoxGeometry(0.14, 0.12, 0.09));
  for (const sz of [-1, 1]) {
    const ls = new THREE.Mesh(sigGeo, leftSignalMat);
    ls.position.set(-W * 0.45, groundClearance + lowerH * 0.52, sz * (L * 0.5 + 0.01));
    bodyTilt.add(ls);

    const rs = new THREE.Mesh(sigGeo, rightSignalMat);
    rs.position.set(W * 0.45, groundClearance + lowerH * 0.52, sz * (L * 0.5 + 0.01));
    bodyTilt.add(rs);
  }

  // Side Mirrors
  const mirrorGeo = track(new THREE.BoxGeometry(0.24, 0.13, 0.16));
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(mirrorGeo, paintMat);
    m.position.set(sx * (W * 0.54), groundClearance + lowerH + 0.12, cabinCenterZ - cabinLen * 0.36);
    bodyTilt.add(m);
  }

  // Yemeni License Plates (front & rear)
  const plateTex = track(createLicensePlateTexture(spec.plateCode, spec.category === 'taxi' || spec.category === 'minibus'));
  const plateGeo = track(new THREE.PlaneGeometry(0.56, 0.2));
  const plateMat = track(new THREE.MeshBasicMaterial({ map: plateTex }));
  const fPlate = new THREE.Mesh(plateGeo, plateMat);
  fPlate.position.set(0, groundClearance + 0.16, -L * 0.5 - 0.16);
  fPlate.rotation.y = Math.PI;
  bodyTilt.add(fPlate);
  const rPlate = new THREE.Mesh(plateGeo, plateMat);
  rPlate.position.set(0, groundClearance + 0.18, L * 0.5 + 0.16);
  bodyTilt.add(rPlate);

  // Category-specific accessories
  if (spec.hasRoofRack) {
    const rackGeo = track(new THREE.BoxGeometry(W * 0.72, 0.08, cabinLen * 0.72));
    const rack = new THREE.Mesh(rackGeo, darkTrimMat);
    rack.position.set(0, cabinTopY + 0.07, cabinCenterZ + 0.15);
    bodyTilt.add(rack);
    // Rear-mounted spare tire on Land Cruiser
    const spareGeo = track(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.26, 16));
    const spare = new THREE.Mesh(spareGeo, tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, groundClearance + lowerH * 0.88, L * 0.5 + 0.16);
    bodyTilt.add(spare);
  }

  if (spec.hasTaxiSign) {
    const signGeo = track(new THREE.BoxGeometry(0.68, 0.2, 0.28));
    const signMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffd23f,
        emissive: 0xffaa00,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
    );
    const taxiSign = new THREE.Mesh(signGeo, signMat);
    taxiSign.position.set(0, cabinTopY + 0.1, cabinCenterZ - 0.25);
    bodyTilt.add(taxiSign);
  }

  if (spec.isMinibus) {
    // Classic Dabbab destination board strip & roof luggage rails
    const destGeo = track(new THREE.BoxGeometry(W * 0.72, 0.18, 0.08));
    const destMat = track(new THREE.MeshStandardMaterial({ color: 0x1b4b73, roughness: 0.5 }));
    const dest = new THREE.Mesh(destGeo, destMat);
    dest.position.set(0, cabinTopY - 0.2, -L * 0.46);
    bodyTilt.add(dest);
  }

  // Interior dashboard & animated steering wheel (for Cockpit camera!)
  let steeringWheel: THREE.Group | null = null;
  if (isPlayer) {
    const dashGeo = track(new THREE.BoxGeometry(W * 0.82, 0.22, 0.38));
    const dash = new THREE.Mesh(dashGeo, darkTrimMat);
    dash.position.set(0, groundClearance + lowerH + 0.02, cabinCenterZ - cabinLen * 0.36);
    bodyTilt.add(dash);

    // Subtle instrument cluster binnacle behind steering wheel
    const binnacleGeo = track(new THREE.BoxGeometry(0.46, 0.12, 0.22));
    const binnacle = new THREE.Mesh(binnacleGeo, darkTrimMat);
    binnacle.position.set(-0.34, groundClearance + lowerH + 0.16, cabinCenterZ - cabinLen * 0.36);
    bodyTilt.add(binnacle);

    steeringWheel = new THREE.Group();
    steeringWheel.position.set(-0.34, groundClearance + lowerH + 0.14, cabinCenterZ - cabinLen * 0.16);
    const wheelRimGeo = track(new THREE.TorusGeometry(0.145, 0.018, 10, 24));
    const wheelRim = new THREE.Mesh(wheelRimGeo, darkTrimMat);
    const hubGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12));
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    const spokeHGeo = track(new THREE.BoxGeometry(0.27, 0.025, 0.02));
    const spokeH = new THREE.Mesh(spokeHGeo, darkTrimMat);
    const spokeVGeo = track(new THREE.BoxGeometry(0.028, 0.14, 0.02));
    const spokeV = new THREE.Mesh(spokeVGeo, darkTrimMat);
    spokeV.position.y = -0.07;
    steeringWheel.add(wheelRim, hub, spokeH, spokeV);
    steeringWheel.rotation.x = -0.32;
    bodyTilt.add(steeringWheel);
  }

  // 4 Spinning Wheels with front steering pivots
  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const tireGeo = track(new THREE.CylinderGeometry(r, r, 0.28, 16));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.3, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeMarkerGeo = track(new THREE.BoxGeometry(0.32, r * 0.95, 0.07));

  const halfW = W * 0.5 - 0.06;
  const frontZ = -spec.wheelBase * 0.5;
  const rearZ = spec.wheelBase * 0.5;

  const wheelCoords: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -halfW, z: frontZ, isFront: true },
    { x: halfW, z: frontZ, isFront: true },
    { x: -halfW, z: rearZ, isFront: false },
    { x: halfW, z: rearZ, isFront: false },
  ];

  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, r, wc.z);
    const wheelMesh = new THREE.Mesh(tireGeo, tireMat);
    wheelMesh.castShadow = !isSoftwareGl;
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    const spokeMesh = new THREE.Mesh(spokeMarkerGeo, darkTrimMat);
    wheelMesh.add(rimMesh, spokeMesh);
    pivot.add(wheelMesh);
    root.add(pivot);
    wheels.push(wheelMesh);
    if (wc.isFront) frontSteerPivots.push(pivot);
  }

  return {
    root,
    bodyTilt,
    wheels,
    frontSteerPivots,
    headlightMat,
    brakeLightMat,
    leftSignalMat,
    rightSignalMat,
    steeringWheel,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/** Build a Yemeni street motorcycle + rider silhouette */
export function buildMotorcycleMesh(): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1e20, roughness: 0.75 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xb83328, roughness: 0.35, metalness: 0.3 });
  const riderMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5a, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc2936d, roughness: 0.7 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff3cc, emissive: 0xffd570, emissiveIntensity: 0.6 });

  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12);
  wGeo.rotateZ(Math.PI / 2);
  const fw = new THREE.Mesh(wGeo, darkMat);
  fw.position.set(0, 0.32, -0.78);
  const rw = new THREE.Mesh(wGeo, darkMat);
  rw.position.set(0, 0.32, 0.78);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.35), bodyMat);
  frame.position.set(0, 0.64, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.08), darkMat);
  handle.position.set(0, 1.04, -0.52);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.12), hlMat);
  hl.position.set(0, 0.9, -0.68);

  // Rider torso + head
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.32), riderMat);
  torso.position.set(0, 1.18, 0.08);
  torso.rotation.x = 0.22;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), skinMat);
  head.position.set(0, 1.62, -0.04);

  g.add(fw, rw, frame, handle, hl, torso, head);
  return g;
}

/** Build an authentic Yemeni highland building with signage, parapet, tanks, solar, or minaret */
export function buildYemeniBuilding(
  def: BuildingDef,
  textures: SharedTextures,
  isSoftwareGl: boolean,
): { group: THREE.Group; windowMaterials: THREE.MeshStandardMaterial[] } {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotation;
  const windowMaterials: THREE.MeshStandardMaterial[] = [];

  if (def.kind === 'fuel_station') {
    // Concrete forecourt pad
    const padMat = new THREE.MeshStandardMaterial({ color: 0x52524f, roughness: 0.88 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 17), padMat);
    pad.position.y = 0.06;
    pad.receiveShadow = !isSoftwareGl;
    group.add(pad);

    // Tall bright canopy roof
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.5 });
    const fasciaMat = new THREE.MeshStandardMaterial({
      color: 0xb9382c,
      emissive: 0x7a1f16,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(18, 0.85, 11.5), canopyMat);
    canopy.position.set(2, 5.4, 0);
    canopy.castShadow = !isSoftwareGl;
    group.add(canopy);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(18.3, 0.65, 11.8), fasciaMat);
    fascia.position.set(2, 5.55, 0);
    group.add(fascia);

    // Station canopy sign
    const signTex = createShopSignTexture(def.nameAr, def.signSubAr, '#b9382c', '#ffd966', textures.anisotropy);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffd266,
      emissiveMap: signTex,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    windowMaterials.push(signMat);
    const signGeo = new THREE.PlaneGeometry(11, 1.55);
    const signF = new THREE.Mesh(signGeo, signMat);
    signF.position.set(2, 5.55, 5.95);
    const signB = new THREE.Mesh(signGeo, signMat);
    signB.position.set(2, 5.55, -5.95);
    signB.rotation.y = Math.PI;
    group.add(signF, signB);

    // 4 steel support pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c5, roughness: 0.45, metalness: 0.4 });
    for (const px of [-4.5, 8.5]) {
      for (const pz of [-3.8, 3.8]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.4, 0.55), pillarMat);
        p.position.set(px, 2.7, pz);
        group.add(p);
      }
    }

    // Two pump islands with glowing displays
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xe6ac27, roughness: 0.4 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x3d3f42, roughness: 0.85 });
    for (const ix of [-0.5, 4.5]) {
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 4.8), baseMat);
      island.position.set(ix, 0.14, 0);
      group.add(island);
      for (const pz of [-1.2, 1.2]) {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.75, 0.55), pumpMat);
        pump.position.set(ix, 1.0, pz);
        group.add(pump);
      }
    }

    // Station office kiosk on west edge
    const officeMat = new THREE.MeshStandardMaterial({ color: 0xe0d8c8, roughness: 0.78 });
    const office = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 6.2), officeMat);
    office.position.set(-10, 1.8, 5);
    group.add(office);

    return { group, windowMaterials };
  }

  // Standard Yemeni multi-story building
  const totalH = def.floors * def.floorHeight;
  const { map: facadeMap, emissiveMap: facadeEmissive } = createYemeniFacadeTexture(
    def.wallColor,
    def.stoneBaseColor,
    def.floors,
    textures.anisotropy,
  );

  const wallMat = new THREE.MeshStandardMaterial({
    map: facadeMap,
    emissive: 0xffd088,
    emissiveMap: facadeEmissive,
    emissiveIntensity: 0.0, // Driven by day/night cycle!
    roughness: 0.84,
    metalness: 0.05,
  });
  windowMaterials.push(wallMat);

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xb9afa0,
    roughness: 0.92,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(def.width, totalH, def.depth), [
    wallMat,
    wallMat,
    roofMat,
    roofMat,
    wallMat,
    wallMat,
  ]);
  body.position.y = totalH * 0.5;
  body.castShadow = !isSoftwareGl;
  body.receiveShadow = !isSoftwareGl;
  group.add(body);

  // Decorative white gypsum stepped parapet rim on rooftop
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: 0.8 });
  const rimH = 0.75;
  const pFront = new THREE.Mesh(new THREE.BoxGeometry(def.width + 0.35, rimH, 0.35), parapetMat);
  pFront.position.set(0, totalH + rimH * 0.5, def.depth * 0.5);
  const pBack = pFront.clone();
  pBack.position.z = -def.depth * 0.5;
  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, rimH, def.depth + 0.35), parapetMat);
  pLeft.position.set(-def.width * 0.5, totalH + rimH * 0.5, 0);
  const pRight = pLeft.clone();
  pRight.position.x = def.width * 0.5;
  group.add(pFront, pBack, pLeft, pRight);

  // Storefront Arabic Signboard & Awning
  if (def.signColor && def.kind !== 'residential') {
    const signTex = createShopSignTexture(
      def.nameAr,
      def.signSubAr,
      def.signColor,
      def.signTextColor ?? '#ffffff',
      textures.anisotropy,
    );
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffeed0,
      emissiveMap: signTex,
      emissiveIntensity: 0.08,
      roughness: 0.45,
    });
    windowMaterials.push(signMat);

    const signW = Math.min(def.width * 0.84, 12.5);
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(signW, 1.55, 0.28), [
      new THREE.MeshStandardMaterial({ color: def.signColor }),
      new THREE.MeshStandardMaterial({ color: def.signColor }),
      new THREE.MeshStandardMaterial({ color: def.signColor }),
      new THREE.MeshStandardMaterial({ color: def.signColor }),
      signMat,
      signMat,
    ]);
    signMesh.position.set(0, def.floorHeight + 0.35, def.depth * 0.5 + 0.24);
    group.add(signMesh);

    // Shop awning overhang
    const awningMat = new THREE.MeshStandardMaterial({ color: def.signColor, roughness: 0.72 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(signW * 0.96, 0.12, 1.45), awningMat);
    awning.position.set(0, def.floorHeight - 0.55, def.depth * 0.5 + 0.72);
    awning.rotation.x = 0.16;
    group.add(awning);
  }

  // Rooftop Yemeni water tanks (cylindrical)
  if (def.hasTanks) {
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x2f6a94, roughness: 0.52 });
    const tankWhite = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.55 });
    for (let i = 0; i < 2; i++) {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 1.45, 10),
        i === 0 ? tankMat : tankWhite,
      );
      tank.position.set(-def.width * 0.25 + i * 2.1, totalH + 0.75, -def.depth * 0.18);
      group.add(tank);
    }
  }

  // Rooftop Solar Panels (ubiquitous on modern Yemeni buildings)
  if (def.hasSolar) {
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x1a2e47,
      roughness: 0.22,
      metalness: 0.65,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xb0b5ba, roughness: 0.4, metalness: 0.8 });
    for (let i = 0; i < 2; i++) {
      const pGroup = new THREE.Group();
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.5), panelMat);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 1.6), frameMat);
      frame.position.y = -0.02;
      pGroup.add(panel, frame);
      pGroup.position.set(def.width * 0.18 - i * 3.1, totalH + 0.9, def.depth * 0.2);
      pGroup.rotation.x = 0.42;
      group.add(pGroup);
    }
  }

  // Iconic Mosque Dome & Tall Minaret (landmark silhouette visible from spawn!)
  if (def.hasMinaret) {
    const domeMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e5c45, roughness: 0.5 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.position.set(0, totalH, 0);
    group.add(dome);

    const mX = -def.width * 0.38;
    const mZ = def.depth * 0.36;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.65, 22, 12), domeMat);
    shaft.position.set(mX, totalH + 9, mZ);
    shaft.castShadow = !isSoftwareGl;
    const balc = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.9, 0.9, 12), trimMat);
    balc.position.set(mX, totalH + 17.5, mZ);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 5.2, 12), domeMat);
    cap.position.set(mX, totalH + 22.6, mZ);
    const crescentMat = new THREE.MeshStandardMaterial({ color: 0xe6b647, metalness: 0.9, roughness: 0.2 });
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.2, 6), crescentMat);
    spire.position.set(mX, totalH + 26, mZ);
    group.add(shaft, balc, cap, spire);
  }

  // === ARTICULATED 3D YEMENI ARCHITECTURAL DEPTH (NO FLAT BOXES) ===
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.stoneBaseColor).offsetHSL(0, 0, 0.06),
    roughness: 0.9,
    metalness: 0.04,
  });
  const corniceMat = new THREE.MeshStandardMaterial({
    color: 0xd4ccbd,
    roughness: 0.84,
    metalness: 0.02,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x3b4044,
    roughness: 0.55,
    metalness: 0.65,
  });

  // 1. Projecting basalt corner pilasters running full building height
  const pilW = 0.68;
  const pilGeo = new THREE.BoxGeometry(pilW, totalH + 0.15, pilW);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pil = new THREE.Mesh(pilGeo, stoneTrimMat);
      pil.position.set(sx * (def.width * 0.5 - 0.14), totalH * 0.5, sz * (def.depth * 0.5 - 0.14));
      pil.castShadow = !isSoftwareGl;
      group.add(pil);
    }
  }

  // 2. Floor-by-floor projecting horizontal concrete slab cornices & drip ledges
  for (let f = 1; f <= def.floors; f++) {
    const slabY = f * def.floorHeight;
    const isTop = f === def.floors;
    const overhang = isTop ? 0.58 : 0.34;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(def.width + overhang * 2, isTop ? 0.34 : 0.22, def.depth + overhang * 2),
      corniceMat,
    );
    slab.position.y = slabY;
    group.add(slab);
  }

  // 3. Ground-floor physical stone arcade columns framing commercial shops
  if (def.kind !== 'mosque') {
    const colCount = Math.max(3, Math.floor(def.width / 4.4));
    const colGeo = new THREE.BoxGeometry(0.56, def.floorHeight, 0.58);
    for (let i = 0; i < colCount; i++) {
      const cx = -def.width * 0.5 + 0.45 + (i / (colCount - 1)) * (def.width - 0.9);
      const colF = new THREE.Mesh(colGeo, stoneTrimMat);
      colF.position.set(cx, def.floorHeight * 0.5, def.depth * 0.5 + 0.16);
      group.add(colF);
    }
  }

  // 4. Rooftop stair-access penthouse tower (غرفة الدرج) & satellite dish
  if (def.kind !== 'mosque' && def.floors >= 2) {
    const hash = Math.abs(Math.round(def.x * 7 + def.z * 13));
    const phW = 3.2 + (hash % 3) * 0.6;
    const phD = 3.0 + (hash % 2) * 0.8;
    const phH = 2.65;
    const phMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.wallColor).offsetHSL(0, 0, -0.04), roughness: 0.88 });
    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(phW, phH, phD), phMat);
    const phX = (hash % 2 === 0 ? -1 : 1) * (def.width * 0.22);
    const phZ = -def.depth * 0.18;
    penthouse.position.set(phX, totalH + phH * 0.5, phZ);
    const phRoof = new THREE.Mesh(new THREE.BoxGeometry(phW + 0.45, 0.24, phD + 0.45), corniceMat);
    phRoof.position.set(phX, totalH + phH + 0.12, phZ);
    const phDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.12), steelFrameMat);
    phDoor.position.set(phX, totalH + 0.95, phZ + phD * 0.5 + 0.04);
    group.add(penthouse, phRoof, phDoor);

    // Classic Yemeni rooftop satellite dish on steel mast
    const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 6), steelFrameMat);
    dishMast.position.set(phX + 1.6, totalH + phH + 0.6, phZ);
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.12, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.42, metalness: 0.35 }),
    );
    dish.position.set(phX + 1.6, totalH + phH + 1.25, phZ);
    dish.rotation.set(0.85, 0.5, 0);
    group.add(dishMast, dish);
  }

  // 5. Exterior split AC condenser units & projecting balconies with steel railings
  if (def.floors >= 3 && def.kind !== 'mosque') {
    const acMat = new THREE.MeshStandardMaterial({ color: 0xc5c1b8, roughness: 0.68, metalness: 0.22 });
    const fanMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.6 });
    const balcMat = new THREE.MeshStandardMaterial({ color: 0xbcb4a6, roughness: 0.86 });
    for (let f = 1; f < Math.min(def.floors, 4); f++) {
      const y = f * def.floorHeight + 1.15;
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.56, 0.38), acMat);
      ac.position.set(def.width * 0.33, y, def.depth * 0.5 + 0.22);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), fanMat);
      fan.rotation.x = Math.PI / 2;
      fan.position.set(def.width * 0.33 - 0.14, y, def.depth * 0.5 + 0.41);
      group.add(ac, fan);

      if (f === 2 || (f === 3 && def.floors >= 5)) {
        const side = f === 2 ? -1 : 1;
        const balcW = Math.min(def.width * 0.36, 4.8);
        const bx = side * def.width * 0.18;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.24, 1.28), balcMat);
        slab.position.set(bx, f * def.floorHeight + 0.12, def.depth * 0.5 + 0.62);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(balcW, 0.08, 0.08), steelFrameMat);
        topRail.position.set(bx, f * def.floorHeight + 1.05, def.depth * 0.5 + 1.2);
        const glassGuard = new THREE.Mesh(
          new THREE.BoxGeometry(balcW - 0.2, 0.72, 0.06),
          new THREE.MeshStandardMaterial({ color: 0x3b484d, roughness: 0.25, metalness: 0.4, transparent: true, opacity: 0.75 }),
        );
        glassGuard.position.set(bx, f * def.floorHeight + 0.64, def.depth * 0.5 + 1.18);
        group.add(slab, topRail, glassGuard);
      }
    }
  }

  return { group, windowMaterials };
}

/** Build an authentic Yemeni roadside concrete electrical utility pole with crossarm & insulators */
export function buildUtilityPoleMesh(): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x87837b, roughness: 0.92 });
  const armMat = new THREE.MeshStandardMaterial({ color: 0x45413c, roughness: 0.72, metalness: 0.35 });
  const insMat = new THREE.MeshStandardMaterial({ color: 0xc8c3ba, roughness: 0.35 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 9.2, 8), concreteMat);
  pole.position.y = 4.6;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.16), armMat);
  arm.position.y = 8.4;
  g.add(pole, arm);

  for (const ix of [-0.95, 0, 0.95]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 8), insMat);
    ins.position.set(ix, 8.6, 0);
    g.add(ins);
  }
  return g;
}

/** Build an authentic multi-part highland Ibb tree (trunk + clustered canopy) */
export function buildTreeMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f5928, roughness: 0.85 });
  const leafMid = new THREE.MeshStandardMaterial({ color: 0x417434, roughness: 0.82 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 7), trunkMat);
  trunk.position.y = 1.2;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), leafDark);
  c1.position.set(0, 3.0, 0);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.08, 0), leafMid);
  c2.position.set(0.75, 2.6, 0.45);
  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), leafMid);
  c3.position.set(-0.68, 2.8, -0.38);
  g.add(c1, c2, c3);
  g.scale.setScalar(scale);
  return g;
}

/** Build a double-arm streetlamp post */
export function buildStreetLightMesh(): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4045, roughness: 0.45, metalness: 0.72 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffc866,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 7.6, 8), poleMat);
  pole.position.y = 3.8;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), poleMat);
  arm.position.y = 7.45;
  const bulbL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.28), bulbMat);
  bulbL.position.set(-1.25, 7.34, 0);
  const bulbR = bulbL.clone();
  bulbR.position.x = 1.25;
  group.add(pole, arm, bulbL, bulbR);
  return { group, bulbMat };
}

/** Build a traffic signal pole with live emissive lamps */
export function buildTrafficLightMesh(): {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.5, metalness: 0.65 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8), poleMat);
  pole.position.y = 2.6;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.28, 0.38), poleMat);
  box.position.set(0, 4.9, 0.12);

  const redMat = new THREE.MeshStandardMaterial({ color: 0x4a1111, emissive: 0xff2211, emissiveIntensity: 0.1 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0x4a3811, emissive: 0xffb311, emissiveIntensity: 0.1 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x114a22, emissive: 0x22ee66, emissiveIntensity: 1.4 });

  const lampGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12);
  lampGeo.rotateX(Math.PI / 2);
  const red = new THREE.Mesh(lampGeo, redMat);
  red.position.set(0, 5.28, 0.31);
  const amber = new THREE.Mesh(lampGeo, amberMat);
  amber.position.set(0, 4.9, 0.31);
  const green = new THREE.Mesh(lampGeo, greenMat);
  green.position.set(0, 4.52, 0.31);

  group.add(pole, box, red, amber, green);
  return { group, redMat, amberMat, greenMat };
}

/** Build a walking Yemeni pedestrian with limbs for stride animation */
export function buildPedestrianMesh(seed: number): {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
} {
  const thobeColors = [0xebe5d8, 0x3b4e5c, 0x6b5a47, 0xd8c8a8, 0x2c4239];
  const color = thobeColors[seed % thobeColors.length];
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc5956f, roughness: 0.72 });
  const capMat = new THREE.MeshStandardMaterial({ color: seed % 2 === 0 ? 0xf2eee4 : 0x5c3626, roughness: 0.9 });

  const legGeo = new THREE.BoxGeometry(0.16, 0.72, 0.18);
  const leftLeg = new THREE.Mesh(legGeo, bodyMat);
  leftLeg.position.set(-0.11, 0.36, 0);
  const rightLeg = new THREE.Mesh(legGeo, bodyMat);
  rightLeg.position.set(0.11, 0.36, 0);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.66, 0.26), bodyMat);
  torso.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), skinMat);
  head.position.y = 1.56;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.1, 8), capMat);
  cap.position.y = 1.66;

  g.add(leftLeg, rightLeg, torso, head, cap);
  return { group: g, leftLeg, rightLeg };
}
