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

/** Real-inspired Yemeni buildings framing the triangle, avenues, and inner corners */
export const BUILDINGS: BuildingDef[] = [
  // === KEY LANDMARKS RIGHT AROUND THE TRIANGLE ===
  {
    id: 'telecom-central',
    kind: 'telecom',
    nameAr: 'مكتب المواصلات وسنترال إب',
    signSubAr: 'النقل والاتصالات · فرع مثلث المواصلات',
    x: 34,
    z: -14,
    width: 22,
    depth: 14,
    floors: 4,
    floorHeight: 3.7,
    rotation: 0.45,
    wallColor: '#d9c9ad',
    stoneBaseColor: '#544e46',
    signColor: '#1b4965',
    signTextColor: '#f6f2e8',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'fuel-station',
    kind: 'fuel_station',
    nameAr: 'محطة المواصلات للمحروقات',
    signSubAr: 'بنزين · ديزل · غاز',
    x: -36,
    z: 49,
    width: 22,
    depth: 15,
    floors: 1,
    floorHeight: 5.5,
    rotation: 0,
    wallColor: '#e9e4d8',
    stoneBaseColor: '#484540',
    signColor: '#b9382c',
    signTextColor: '#f6d155',
  },
  {
    id: 'mosque-noor',
    kind: 'mosque',
    nameAr: 'مسجد النور',
    signSubAr: 'مثلث المواصلات – إب',
    x: 24,
    z: -56,
    width: 18,
    depth: 18,
    floors: 3,
    floorHeight: 4.1,
    rotation: 0,
    wallColor: '#e3d6bc',
    stoneBaseColor: '#4f4840',
    signColor: '#1e5c45',
    signTextColor: '#f6efd8',
    hasMinaret: true,
  },
  {
    id: 'restaurant-green',
    kind: 'restaurant',
    nameAr: 'مطعم اللواء الأخضر الشعبي',
    signSubAr: 'مضبي · مندي · سلتة وفحسة',
    x: -30,
    z: -12,
    width: 18,
    depth: 13,
    floors: 4,
    floorHeight: 3.6,
    rotation: -0.45,
    wallColor: '#d7be9e',
    stoneBaseColor: '#5c5247',
    signColor: '#1f5e3e',
    signTextColor: '#f7d774',
    hasSolar: true,
    hasTanks: true,
  },

  // === SOUTH TAIZ STREET (West & East sides) ===
  {
    id: 'parts-baraka',
    kind: 'parts_shop',
    nameAr: 'البركة لقطع غيار السيارات',
    signSubAr: 'تويوتا · هيلوكس · لاندكروزر الأصلي',
    x: 24,
    z: 48,
    width: 14,
    depth: 18,
    floors: 4,
    floorHeight: 3.6,
    rotation: -Math.PI / 2,
    wallColor: '#ccbca1',
    stoneBaseColor: '#4f4a43',
    signColor: '#8d2b24',
    signTextColor: '#f8f2e4',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'tire-najm',
    kind: 'tire_shop',
    nameAr: 'بنشر وإطارات النجم',
    signSubAr: 'تغيير زيوت · ترصيص · هواء',
    x: 24,
    z: 70,
    width: 14,
    depth: 15,
    floors: 3,
    floorHeight: 3.5,
    rotation: -Math.PI / 2,
    wallColor: '#c9a98b',
    stoneBaseColor: '#554d45',
    signColor: '#25394a',
    signTextColor: '#f3c654',
    hasTanks: true,
  },
  {
    id: 'grocery-khair',
    kind: 'grocery',
    nameAr: 'تموينات وبقالة الخير',
    signSubAr: 'مواد غذائية · مياه · مشروبات',
    x: -24,
    z: 74,
    width: 14,
    depth: 16,
    floors: 4,
    floorHeight: 3.55,
    rotation: Math.PI / 2,
    wallColor: '#e0d3bd',
    stoneBaseColor: '#595046',
    signColor: '#1d4f6e',
    signTextColor: '#ffffff',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'res-sw-1',
    kind: 'residential',
    nameAr: 'عمارة الأمل التجارية',
    signSubAr: 'شقق ومكاتب للإيجار',
    x: 25,
    z: 92,
    width: 16,
    depth: 16,
    floors: 5,
    floorHeight: 3.5,
    rotation: -Math.PI / 2,
    wallColor: '#d5c6ab',
    stoneBaseColor: '#4c463f',
    signColor: '#43382c',
    signTextColor: '#efe6d0',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'res-sw-2',
    kind: 'pharmacy',
    nameAr: 'صيدلية الشفاء الحديثة',
    signSubAr: 'أدوية ومستلزمات طبية · 24 ساعة',
    x: -25,
    z: 96,
    width: 15,
    depth: 14,
    floors: 4,
    floorHeight: 3.6,
    rotation: Math.PI / 2,
    wallColor: '#ded6c6',
    stoneBaseColor: '#524c45',
    signColor: '#146b53',
    signTextColor: '#ffffff',
    hasTanks: true,
  },

  // === EAST MAITAM ROAD ===
  {
    id: 'dealer-toyota',
    kind: 'dealer',
    nameAr: 'معرض إب للسيارات',
    signSubAr: 'بيع وشراء وتبديل السيارات اليابانية',
    x: 52,
    z: 42,
    width: 20,
    depth: 14,
    floors: 3,
    floorHeight: 3.9,
    rotation: 0,
    wallColor: '#dcd5c7',
    stoneBaseColor: '#4b453e',
    signColor: '#23313f',
    signTextColor: '#f3d068',
    hasSolar: true,
  },
  {
    id: 'cafe-saba',
    kind: 'cafe',
    nameAr: 'بوفية ومقهى سبأ',
    signSubAr: 'قهوة يمنية · شاي عدني · عصائر',
    x: 78,
    z: 40,
    width: 16,
    depth: 12,
    floors: 3,
    floorHeight: 3.5,
    rotation: 0,
    wallColor: '#cfa882',
    stoneBaseColor: '#56493d',
    signColor: '#5a3220',
    signTextColor: '#f6d483',
    hasTanks: true,
  },
  {
    id: 'furniture-ibb',
    kind: 'furniture',
    nameAr: 'مفروشات إب الحديثة',
    signSubAr: 'أثاث منزلي · سجاد · ستائر',
    x: 80,
    z: -4,
    width: 18,
    depth: 14,
    floors: 5,
    floorHeight: 3.5,
    rotation: 0,
    wallColor: '#dacbb2',
    stoneBaseColor: '#4e4840',
    signColor: '#693c2a',
    signTextColor: '#f7efd8',
    hasSolar: true,
    hasTanks: true,
  },

  // === WEST RING ROAD (toward جولة العدين) ===
  {
    id: 'west-shop-1',
    kind: 'parts_shop',
    nameAr: 'مركز العدين للبطاريات والإطارات',
    signSubAr: 'كهرباء سيارات · فحص كمبيوتر',
    x: -66,
    z: 42,
    width: 18,
    depth: 13,
    floors: 4,
    floorHeight: 3.55,
    rotation: 0,
    wallColor: '#ccb9a0',
    stoneBaseColor: '#4a453e',
    signColor: '#1f445c',
    signTextColor: '#f6d155',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'west-res-2',
    kind: 'residential',
    nameAr: 'برج المواصلات السكني',
    signSubAr: 'محلات تجارية وشقق سكنية',
    x: -90,
    z: 43,
    width: 16,
    depth: 14,
    floors: 6,
    floorHeight: 3.4,
    rotation: 0,
    wallColor: '#c7a484',
    stoneBaseColor: '#4d463e',
    signColor: '#3a342e',
    signTextColor: '#ede4d2',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'west-cafe',
    kind: 'grocery',
    nameAr: 'سوبر ماركت ربي',
    signSubAr: 'تموينات شاملة · مخابز',
    x: -82,
    z: 2,
    width: 18,
    depth: 13,
    floors: 4,
    floorHeight: 3.55,
    rotation: 0,
    wallColor: '#e2d7c2',
    stoneBaseColor: '#554d45',
    signColor: '#235e43',
    signTextColor: '#f8f2e4',
    hasSolar: true,
    hasTanks: true,
  },

  // === NORTH CITY CENTER / SANA'A ROAD ===
  {
    id: 'north-res-1',
    kind: 'residential',
    nameAr: 'عمارة الشموخ',
    signSubAr: 'مركز تجاري وخدمات',
    x: -24,
    z: -52,
    width: 15,
    depth: 17,
    floors: 5,
    floorHeight: 3.5,
    rotation: Math.PI / 2,
    wallColor: '#d3b899',
    stoneBaseColor: '#4f4840',
    signColor: '#3c433e',
    signTextColor: '#efe7d2',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'north-res-2',
    kind: 'restaurant',
    nameAr: 'مطعم ومطابخ حضرموت',
    signSubAr: 'مأكولات شعبية · وجبات عائلية',
    x: -25,
    z: -80,
    width: 15,
    depth: 15,
    floors: 4,
    floorHeight: 3.6,
    rotation: Math.PI / 2,
    wallColor: '#dfd1b8',
    stoneBaseColor: '#524b42',
    signColor: '#7a2c22',
    signTextColor: '#f8e090',
    hasSolar: true,
    hasTanks: true,
  },
  {
    id: 'north-res-3',
    kind: 'residential',
    nameAr: 'مركز إب التجاري',
    signSubAr: 'إلكترونيات · هواتف · صيانة',
    x: 24,
    z: -84,
    width: 16,
    depth: 16,
    floors: 5,
    floorHeight: 3.55,
    rotation: -Math.PI / 2,
    wallColor: '#cbbba0',
    stoneBaseColor: '#4d463e',
    signColor: '#1f3e59',
    signTextColor: '#f5f0e2',
    hasSolar: true,
    hasTanks: true,
  },

  // === OUTER FILL BUILDINGS (authentic Yemeni highland density) ===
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
    wallColor: '#d9c8ac',
    stoneBaseColor: '#504a42',
    hasTanks: true,
    hasSolar: true,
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
    wallColor: '#c9a684',
    stoneBaseColor: '#534941',
    hasTanks: true,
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
    wallColor: '#ded2ba',
    stoneBaseColor: '#4e4841',
    hasTanks: true,
    hasSolar: true,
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
    wallColor: '#d2be9f',
    stoneBaseColor: '#554d45',
    hasTanks: true,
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
