import { BuildingDef, RoadSegment, Vec2 } from './types';

/**
 * Geographic layout of مثلث المواصلات (Transport Triangle), Ibb, Yemen.
 * Coordinate convention:
 *   +X = East (toward ميتم / جبل بعدان)
 *   -X = West (toward الخط الدائري / جولة العدين)
 *   -Z = North (toward وسط المدينة / طريق صنعاء)
 *   +Z = South (toward شارع تعز / سوق شبان)
 *   Y  = Elevation (0 = asphalt road level)
 */

export const WORLD_BOUND = 148;
export const MOUNTAIN_INNER_RADIUS = 162;

/** The iconic triangular central median island of مثلث المواصلات */
export const TRIANGLE_ISLAND: Vec2[] = [
  { x: -13.5, z: 14.5 }, // South-West corner
  { x: 13.5, z: 14.5 },  // South-East corner
  { x: 0, z: -18.5 },    // North apex pointing to city center
];

/** Center of the triangle island */
export const TRIANGLE_CENTER: Vec2 = { x: 0, z: 3.5 };

/** Primary roads forming the triangle + 4 cardinal avenues + outer ring loop (zero dead ends) */
export const ROAD_SEGMENTS: RoadSegment[] = [
  // Central triangle circulation loop (surrounding the median island)
  {
    id: 'tri-south',
    nameAr: 'مثلث المواصلات (الجنوب)',
    from: { x: -24, z: 22 },
    to: { x: 24, z: 22 },
    width: 14,
    hasCrosswalks: true,
  },
  {
    id: 'tri-east',
    nameAr: 'مثلث المواصلات (الشرق)',
    from: { x: 21, z: 22 },
    to: { x: 0, z: -28 },
    width: 13,
  },
  {
    id: 'tri-west',
    nameAr: 'مثلث المواصلات (الغرب)',
    from: { x: -21, z: 22 },
    to: { x: 0, z: -28 },
    width: 13,
  },

  // Cardinal Avenue 1: شارع تعز (South toward Taiz / سوق شبان)
  {
    id: 'taiz-south',
    nameAr: 'شارع تعز',
    from: { x: 0, z: 22 },
    to: { x: 0, z: 120 },
    width: 18,
    hasMedian: true,
    hasCrosswalks: true,
  },
  // Cardinal Avenue 2: امتداد شارع تعز / طريق صنعاء (North toward city center)
  {
    id: 'city-north',
    nameAr: 'طريق وسط المدينة – صنعاء',
    from: { x: 0, z: -26 },
    to: { x: 0, z: -120 },
    width: 18,
    hasMedian: true,
    hasCrosswalks: true,
  },
  // Cardinal Avenue 3: الخط الدائري الغربي (West toward جولة العدين)
  {
    id: 'ring-west',
    nameAr: 'الخط الدائري – جولة العدين',
    from: { x: -22, z: 22 },
    to: { x: -120, z: 22 },
    width: 17,
    hasMedian: true,
    hasCrosswalks: true,
  },
  // Cardinal Avenue 4: طريق ميتم الشرقي (East toward ميتم)
  {
    id: 'maitam-east',
    nameAr: 'طريق ميتم',
    from: { x: 22, z: 22 },
    to: { x: 120, z: 22 },
    width: 16,
    hasMedian: true,
    hasCrosswalks: true,
  },

  // Outer connecting ring boulevard (eliminates dead ends & creates seamless city loop)
  {
    id: 'outer-se',
    nameAr: 'الشارع الدائري الجنوبي الشرقي',
    from: { x: 120, z: 22 },
    to: { x: 0, z: 120 },
    width: 13,
  },
  {
    id: 'outer-sw',
    nameAr: 'الشارع الدائري الجنوبي الغربي',
    from: { x: 0, z: 120 },
    to: { x: -120, z: 22 },
    width: 13,
  },
  {
    id: 'outer-nw',
    nameAr: 'الخط الدائري الشمالي الغربي',
    from: { x: -120, z: 22 },
    to: { x: 0, z: -120 },
    width: 13,
  },
  {
    id: 'outer-ne',
    nameAr: 'الخط الدائري الشمالي الشرقي',
    from: { x: 0, z: -120 },
    to: { x: 120, z: 22 },
    width: 13,
  },

  // Inner secondary service connector (north side shortcut near Telecom & Mosque)
  {
    id: 'service-nw',
    nameAr: 'شارع الخدمات الغربي',
    from: { x: -64, z: 22 },
    to: { x: 0, z: -64 },
    width: 10,
  },
  {
    id: 'service-ne',
    nameAr: 'شارع المواصلات الفرعي',
    from: { x: 64, z: 22 },
    to: { x: 0, z: -64 },
    width: 10,
  },
];

/** Fuel station interactive refuel zone (محطة المواصلات للمحروقات) */
export const FUEL_STATION_ZONE = {
  x: -36,
  z: 49,
  radius: 13,
  nameAr: 'محطة المواصلات للمحروقات',
};

/** Authentic spawn point on شارع تعز looking directly north at مثلث المواصلات */
export const PLAYER_SPAWN = {
  x: 4.6,
  z: 58,
  heading: 0, // facing North (-Z)
};

/**
 * Real-world macro layout of مثلث المواصلات (~13.9°N, 44.1°E, between Al-Dhihar & Al-Mashannah districts).
 * Public geographic sources verify the junction's connecting arteries (الخط الدائري / خط ميتم، شارع تعز،
 * طريق العدين). Individual storefronts without verified public street-level photos are labeled honestly
 * by commercial category and marked `needs_photo` rather than inventing business names or logos.
 */
export const BUILDINGS: BuildingDef[] = [
  // === VERIFIED MACRO ZONE: TELECOM / TRANSPORT OFFICE AREA ===
  {
    id: 'telecom-central',
    kind: 'telecom',
    nameAr: 'فرع المواصلات والاتصالات',
    signSubAr: 'مثلث المواصلات · إب',
    x: 34,
    z: -14,
    width: 22,
    depth: 14,
    floors: 4,
    floorHeight: 3.7,
    rotation: 0.45,
    wallColor: '#cfc3ae',
    stoneBaseColor: '#4c463f',
    signColor: '#243c4d',
    signTextColor: '#efe8d8',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'verified_landmark',
  },
  {
    id: 'fuel-station',
    kind: 'fuel_station',
    nameAr: 'محطة وقود',
    signSubAr: 'بنزين · ديزل · يتطلب توثيق الاسم',
    x: -36,
    z: 49,
    width: 22,
    depth: 15,
    floors: 1,
    floorHeight: 5.5,
    rotation: 0,
    wallColor: '#dcd6c9',
    stoneBaseColor: '#45413c',
    signColor: '#8d2f28',
    signTextColor: '#f3d98b',
    verificationStatus: 'needs_photo',
  },
  {
    id: 'mosque-noor',
    kind: 'mosque',
    nameAr: 'مسجد محلي',
    signSubAr: 'يتطلب مطابقة الاسم والتصوير الميداني',
    x: 24,
    z: -56,
    width: 18,
    depth: 18,
    floors: 3,
    floorHeight: 4.1,
    rotation: 0,
    wallColor: '#d9ceb8',
    stoneBaseColor: '#4b443c',
    signColor: '#234a3b',
    signTextColor: '#f0e9d6',
    hasMinaret: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'restaurant-green',
    kind: 'restaurant',
    nameAr: 'مطعم وبوفيه محلي',
    signSubAr: 'مأكولات شعبية · يتطلب تصوير الواجهة',
    x: -30,
    z: -12,
    width: 18,
    depth: 13,
    floors: 4,
    floorHeight: 3.6,
    rotation: -0.45,
    wallColor: '#c9b8a0',
    stoneBaseColor: '#524940',
    signColor: '#2c4d3b',
    signTextColor: '#efe6d0',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },

  // === SOUTH TAIZ STREET ===
  {
    id: 'parts-baraka',
    kind: 'parts_shop',
    nameAr: 'محل قطع غيار سيارات',
    signSubAr: 'واجهة مرجعية مؤقتة · يتطلب تصوير ميداني',
    x: 24,
    z: 48,
    width: 14,
    depth: 18,
    floors: 4,
    floorHeight: 3.6,
    rotation: -Math.PI / 2,
    wallColor: '#bfb19a',
    stoneBaseColor: '#47423c',
    signColor: '#6f2e28',
    signTextColor: '#f2ebdc',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'tire-najm',
    kind: 'tire_shop',
    nameAr: 'ورشة إصلاح سيارات وإطارات',
    signSubAr: 'صيانة وبنشر · يتطلب تصوير ميداني',
    x: 24,
    z: 70,
    width: 14,
    depth: 15,
    floors: 3,
    floorHeight: 3.5,
    rotation: -Math.PI / 2,
    wallColor: '#b89f87',
    stoneBaseColor: '#4a433c',
    signColor: '#2b3742',
    signTextColor: '#e8d7ad',
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'grocery-khair',
    kind: 'grocery',
    nameAr: 'بقالة ومواد غذائية',
    signSubAr: 'متجر تجاري · يتطلب تصوير ميداني',
    x: -24,
    z: 74,
    width: 14,
    depth: 16,
    floors: 4,
    floorHeight: 3.55,
    rotation: Math.PI / 2,
    wallColor: '#cec3af',
    stoneBaseColor: '#4e473f',
    signColor: '#284557',
    signTextColor: '#f3efe6',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'res-sw-1',
    kind: 'residential',
    nameAr: 'مبنى سكني وتجاري',
    signSubAr: 'محلات ملابس وأسواق محلية',
    x: 25,
    z: 92,
    width: 16,
    depth: 16,
    floors: 5,
    floorHeight: 3.5,
    rotation: -Math.PI / 2,
    wallColor: '#c8b9a1',
    stoneBaseColor: '#46403a',
    signColor: '#3d352c',
    signTextColor: '#e8e0cc',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'res-sw-2',
    kind: 'pharmacy',
    nameAr: 'صيدلية محلية',
    signSubAr: 'يتطلب مطابقة الاسم والتصوير الميداني',
    x: -25,
    z: 96,
    width: 15,
    depth: 14,
    floors: 4,
    floorHeight: 3.6,
    rotation: Math.PI / 2,
    wallColor: '#d0c8b8',
    stoneBaseColor: '#49433d',
    signColor: '#215446',
    signTextColor: '#f2f0ea',
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },

  // === EAST MAITAM ROAD ===
  {
    id: 'dealer-toyota',
    kind: 'dealer',
    nameAr: 'معرض سيارات',
    signSubAr: 'دائري خط ميتم · يتطلب تصوير ميداني',
    x: 52,
    z: 42,
    width: 20,
    depth: 14,
    floors: 3,
    floorHeight: 3.9,
    rotation: 0,
    wallColor: '#cbc3b5',
    stoneBaseColor: '#45403a',
    signColor: '#27313b',
    signTextColor: '#e5cb83',
    hasSolar: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'cafe-saba',
    kind: 'cafe',
    nameAr: 'بوفيه ومقهى',
    signSubAr: 'يتطلب تصوير ميداني للواجهة',
    x: 78,
    z: 40,
    width: 16,
    depth: 12,
    floors: 3,
    floorHeight: 3.5,
    rotation: 0,
    wallColor: '#c0a285',
    stoneBaseColor: '#4c4136',
    signColor: '#4b3124',
    signTextColor: '#edd7a6',
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'furniture-ibb',
    kind: 'furniture',
    nameAr: 'محل ملابس وأقمشة',
    signSubAr: 'محل تجاري · يتطلب تصوير ميداني',
    x: 80,
    z: -4,
    width: 18,
    depth: 14,
    floors: 5,
    floorHeight: 3.5,
    rotation: 0,
    wallColor: '#cbbda5',
    stoneBaseColor: '#47413a',
    signColor: '#56392c',
    signTextColor: '#efe7d2',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },

  // === WEST RING ROAD (toward جولة العدين) ===
  {
    id: 'west-shop-1',
    kind: 'parts_shop',
    nameAr: 'محل أدوات كهربائية وبطاريات',
    signSubAr: 'طريق العدين · يتطلب تصوير ميداني',
    x: -66,
    z: 42,
    width: 18,
    depth: 13,
    floors: 4,
    floorHeight: 3.55,
    rotation: 0,
    wallColor: '#bfa990',
    stoneBaseColor: '#443f38',
    signColor: '#253c4c',
    signTextColor: '#e8d08d',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'west-res-2',
    kind: 'residential',
    nameAr: 'مبنى سكني وتجاري',
    signSubAr: 'سوق محلي · يتطلب تصوير ميداني',
    x: -90,
    z: 43,
    width: 16,
    depth: 14,
    floors: 6,
    floorHeight: 3.4,
    rotation: 0,
    wallColor: '#b99b7f',
    stoneBaseColor: '#453f38',
    signColor: '#37322d',
    signTextColor: '#e6dfd0',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'west-cafe',
    kind: 'grocery',
    nameAr: 'سوبر ماركت ومواد غذائية',
    signSubAr: 'يتطلب تصوير ميداني',
    x: -82,
    z: 2,
    width: 18,
    depth: 13,
    floors: 4,
    floorHeight: 3.55,
    rotation: 0,
    wallColor: '#d1c7b4',
    stoneBaseColor: '#4d463e',
    signColor: '#254a39',
    signTextColor: '#f0eadb',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },

  // === NORTH CITY CENTER / SANA'A ROAD ===
  {
    id: 'north-res-1',
    kind: 'residential',
    nameAr: 'عمارة تجارية',
    signSubAr: 'يتطلب مطابقة الواجهة',
    x: -24,
    z: -52,
    width: 15,
    depth: 17,
    floors: 5,
    floorHeight: 3.5,
    rotation: Math.PI / 2,
    wallColor: '#c3ad92',
    stoneBaseColor: '#48413a',
    signColor: '#393f3b',
    signTextColor: '#e6e0ce',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'north-res-2',
    kind: 'restaurant',
    nameAr: 'مطعم محلي',
    signSubAr: 'يتطلب تصوير ميداني',
    x: -25,
    z: -80,
    width: 15,
    depth: 15,
    floors: 4,
    floorHeight: 3.6,
    rotation: Math.PI / 2,
    wallColor: '#cfc2ac',
    stoneBaseColor: '#4b443c',
    signColor: '#5e2e27',
    signTextColor: '#efe1b9',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'north-res-3',
    kind: 'residential',
    nameAr: 'مركز تجاري محلي',
    signSubAr: 'يتطلب تصوير ميداني',
    x: 24,
    z: -84,
    width: 16,
    depth: 16,
    floors: 5,
    floorHeight: 3.55,
    rotation: -Math.PI / 2,
    wallColor: '#bfb19a',
    stoneBaseColor: '#464038',
    signColor: '#25394a',
    signTextColor: '#ece7da',
    hasSolar: true,
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },

  // === OUTER FILL BUILDINGS (muted Yemeni highland residential blocks) ===
  {
    id: 'fill-se-1',
    kind: 'residential',
    nameAr: 'مبنى سكني',
    x: 56,
    z: 66,
    width: 15,
    depth: 13,
    floors: 4,
    floorHeight: 3.4,
    rotation: -0.78,
    wallColor: '#c9b99f',
    stoneBaseColor: '#49433c',
    hasTanks: true,
    hasSolar: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'fill-sw-1',
    kind: 'residential',
    nameAr: 'مبنى سكني',
    x: -58,
    z: 68,
    width: 16,
    depth: 14,
    floors: 3,
    floorHeight: 3.4,
    rotation: 0.78,
    wallColor: '#ba9f82',
    stoneBaseColor: '#4b423a',
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'fill-ne-1',
    kind: 'residential',
    nameAr: 'مبنى سكني',
    x: 56,
    z: -48,
    width: 16,
    depth: 14,
    floors: 5,
    floorHeight: 3.45,
    rotation: 0.72,
    wallColor: '#cdc1ab',
    stoneBaseColor: '#47413b',
    hasTanks: true,
    hasSolar: true,
    verificationStatus: 'needs_photo',
  },
  {
    id: 'fill-nw-1',
    kind: 'residential',
    nameAr: 'مبنى سكني',
    x: -56,
    z: -48,
    width: 17,
    depth: 13,
    floors: 4,
    floorHeight: 3.45,
    rotation: -0.72,
    wallColor: '#c2b095',
    stoneBaseColor: '#4c453e',
    hasTanks: true,
    verificationStatus: 'needs_photo',
  },
];

/** Traffic loop waypoints for AI Yemeni vehicles & motorcycles */
export interface TrafficLoop {
  id: string;
  points: Vec2[];
  speedMs: number;
}

export const TRAFFIC_LOOPS: TrafficLoop[] = [
  // Inner triangle loop clockwise around مثلث المواصلات
  {
    id: 'tri-loop-cw',
    points: [
      { x: 18, z: 24 },
      { x: 18, z: 14 },
      { x: 2, z: -26 },
      { x: -18, z: 14 },
      { x: -18, z: 24 },
    ],
    speedMs: 8.5,
  },
  // Outer city ring clockwise
  {
    id: 'outer-cw',
    points: [
      { x: 5, z: 112 },
      { x: 112, z: 25 },
      { x: 5, z: -112 },
      { x: -112, z: 25 },
    ],
    speedMs: 13.0,
  },
  // Outer city ring counter-clockwise
  {
    id: 'outer-ccw',
    points: [
      { x: -5, z: 116 },
      { x: -116, z: 19 },
      { x: -5, z: -116 },
      { x: 116, z: 19 },
    ],
    speedMs: 11.5,
  },
  // North-South Taiz avenue loop via outer connectors
  {
    id: 'taiz-loop',
    points: [
      { x: 4.8, z: 95 },
      { x: 4.8, z: 28 },
      { x: 18, z: 16 },
      { x: 4.8, z: -30 },
      { x: 4.8, z: -102 },
      { x: 108, z: 18 },
    ],
    speedMs: 10.5,
  },
  // West-East Maitam <-> Ring Road shuttle loop
  {
    id: 'east-west-loop',
    points: [
      { x: -98, z: 26 },
      { x: -24, z: 26 },
      { x: 24, z: 26 },
      { x: 98, z: 26 },
      { x: 98, z: 18 },
      { x: 24, z: 18 },
      { x: 0, z: -22 },
      { x: -24, z: 18 },
      { x: -98, z: 18 },
    ],
    speedMs: 9.5,
  },
];

/** Sidewalk pedestrian routes */
export const PEDESTRIAN_PATHS: Vec2[][] = [
  [
    { x: 12, z: 34 },
    { x: 12, z: 95 },
  ],
  [
    { x: -12, z: 34 },
    { x: -12, z: 92 },
  ],
  [
    { x: -26, z: 33 },
    { x: -95, z: 33 },
  ],
  [
    { x: 26, z: 33 },
    { x: 95, z: 33 },
  ],
  [
    { x: 12, z: -32 },
    { x: 12, z: -90 },
  ],
  [
    { x: -12, z: -32 },
    { x: -12, z: -90 },
  ],
];

/** Point-to-segment distance helper (pure math) */
export function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) {
    return Math.hypot(p.x - a.x, p.z - a.z);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

/** Check if a point lies inside the central triangle median island */
export function isPointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > p.z !== zj > p.z &&
      p.x < ((xj - xi) * (p.z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Returns nearest road info and whether the position is on paved asphalt */
export function getRoadInfoAt(x: number, z: number): {
  onRoad: boolean;
  streetNameAr: string;
  nearestDistance: number;
  inTriangleIsland: boolean;
} {
  const p = { x, z };
  const inTriangleIsland = isPointInPolygon(p, TRIANGLE_ISLAND);
  if (inTriangleIsland) {
    return {
      onRoad: false,
      streetNameAr: 'جزيرة مثلث المواصلات',
      nearestDistance: 0,
      inTriangleIsland: true,
    };
  }

  let bestSeg = ROAD_SEGMENTS[0];
  let bestDist = Infinity;
  let onRoad = false;

  for (const seg of ROAD_SEGMENTS) {
    const d = distanceToSegment(p, seg.from, seg.to);
    if (d <= seg.width * 0.5 + 0.5) {
      onRoad = true;
    }
    if (d < bestDist) {
      bestDist = d;
      bestSeg = seg;
    }
  }

  // Fuel station forecourt is also paved!
  if (Math.hypot(x - FUEL_STATION_ZONE.x, z - FUEL_STATION_ZONE.z) <= 16) {
    return {
      onRoad: true,
      streetNameAr: FUEL_STATION_ZONE.nameAr,
      nearestDistance: 0,
      inTriangleIsland: false,
    };
  }

  return {
    onRoad,
    streetNameAr: bestSeg.nameAr,
    nearestDistance: bestDist,
    inTriangleIsland: false,
  };
}

/** Distance from point to fuel station refuel pumps */
export function isNearFuelStation(x: number, z: number): boolean {
  return Math.hypot(x - FUEL_STATION_ZONE.x, z - FUEL_STATION_ZONE.z) <= FUEL_STATION_ZONE.radius;
}

/** Returns collision normal & overlap against buildings (oriented boxes simplified via local transform) */
export interface CollisionHit {
  hit: boolean;
  nx: number;
  nz: number;
  penetration: number;
  source: 'building' | 'island' | 'boundary';
}

export function checkWorldCollision(
  x: number,
  z: number,
  radius: number,
): CollisionHit {
  // World perimeter mountain barrier
  const distFromOrigin = Math.hypot(x, z);
  if (distFromOrigin + radius > WORLD_BOUND) {
    const inv = 1 / (distFromOrigin || 1);
    return {
      hit: true,
      nx: -x * inv,
      nz: -z * inv,
      penetration: distFromOrigin + radius - WORLD_BOUND,
      source: 'boundary',
    };
  }

  // Buildings (skip fuel station canopy so player can drive right under it to refuel!)
  for (const b of BUILDINGS) {
    if (b.kind === 'fuel_station') {
      // Only collide with the thin side office back wall
      const officeX = b.x - 10;
      const officeZ = b.z + 5;
      const dx = x - officeX;
      const dz = z - officeZ;
      const hw = 2.6;
      const hd = 3.2;
      const cx = Math.max(-hw, Math.min(hw, dx));
      const cz = Math.max(-hd, Math.min(hd, dz));
      const rx = dx - cx;
      const rz = dz - cz;
      const d = Math.hypot(rx, rz);
      if (d < radius) {
        const nx = d > 1e-4 ? rx / d : 1;
        const nz = d > 1e-4 ? rz / d : 0;
        return { hit: true, nx, nz, penetration: radius - d, source: 'building' };
      }
      continue;
    }

    const dx = x - b.x;
    const dz = z - b.z;
    const cos = Math.cos(-b.rotation);
    const sin = Math.sin(-b.rotation);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const hw = b.width * 0.5;
    const hd = b.depth * 0.5;
    const cx = Math.max(-hw, Math.min(hw, lx));
    const cz = Math.max(-hd, Math.min(hd, lz));
    const rx = lx - cx;
    const rz = lz - cz;
    const dist = Math.hypot(rx, rz);

    if (dist < radius) {
      let lnx = 0;
      let lnz = 0;
      let penetration = radius - dist;
      if (dist > 1e-4) {
        lnx = rx / dist;
        lnz = rz / dist;
      } else {
        const ox = hw - Math.abs(lx);
        const oz = hd - Math.abs(lz);
        if (ox < oz) {
          lnx = lx >= 0 ? 1 : -1;
          penetration = ox + radius;
        } else {
          lnz = lz >= 0 ? 1 : -1;
          penetration = oz + radius;
        }
      }
      const wCos = Math.cos(b.rotation);
      const wSin = Math.sin(b.rotation);
      return {
        hit: true,
        nx: lnx * wCos - lnz * wSin,
        nz: lnx * wSin + lnz * wCos,
        penetration,
        source: 'building',
      };
    }
  }

  // Central triangle island monument collision (small inner core so curb can be grazed gently)
  const monDist = Math.hypot(x - TRIANGLE_CENTER.x, z - TRIANGLE_CENTER.z);
  const monRadius = 3.6;
  if (monDist < monRadius + radius) {
    const inv = 1 / (monDist || 1);
    return {
      hit: true,
      nx: (x - TRIANGLE_CENTER.x) * inv,
      nz: (z - TRIANGLE_CENTER.z) * inv,
      penetration: monRadius + radius - monDist,
      source: 'island',
    };
  }

  return { hit: false, nx: 0, nz: 0, penetration: 0, source: 'boundary' };
}
