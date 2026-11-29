export const TIER_MAP = {
  alta: 'high',
  media: 'mid',
  baja: 'budget',
} as const;

export type TierKey = keyof typeof TIER_MAP;

export const TIER_MULTIPLIER: Record<TierKey, number> = {
  alta: 1.25,
  media: 1.0,
  baja: 0.82,
};

export const CURATED_COUNTS = {
  houses: {
    high: 56,
    mid: 56,
    budget: 58,
  },
  rooms: {
    high: 75,
    mid: 75,
    budget: 76,
  },
  profiles: {
    landlords: {
      men: 150,
      women: 150,
    },
    students: {
      men: 150,
      women: 150,
    },
  },
} as const;

export type SeedScale = 'base' | 'variant';

type SeedProfile = {
  pensions: number;
  landlords: number;
  students: number;
  reports: number;
  proposals: number;
  cityTargets: Readonly<Record<string, number>>;
};

export const SEED_PROFILES: Readonly<Record<SeedScale, SeedProfile>> = {
  base: {
    pensions: 400,
    landlords: 290,
    students: 400,
    reports: 48,
    proposals: 32,
    cityTargets: {
      Santiago: 70,
      Valparaíso: 62,
      'Viña del Mar': 52,
      Concepción: 66,
      Valdivia: 27,
      Temuco: 26,
      Antofagasta: 24,
      'La Serena': 23,
      Talca: 20,
    },
  },
  variant: {
    pensions: 1200,
    landlords: 800,
    students: 1050,
    reports: 144,
    proposals: 96,
    cityTargets: {
      Santiago: 200,
      Valparaíso: 178,
      'Viña del Mar': 148,
      Concepción: 224,
      Valdivia: 81,
      Temuco: 78,
      Antofagasta: 72,
      'La Serena': 69,
      Talca: 60,
    },
  },
};

export const CITY_BASE_MEDIAN: Record<string, number> = {
  Santiago: 290000,
  Valparaíso: 260000,
  'Viña del Mar': 275000,
  Concepción: 240000,
  Valdivia: 250000,
  Temuco: 230000,
  Antofagasta: 310000,
  'La Serena': 255000,
  Talca: 220000,
};

export const CITY_NEIGHBORHOODS: Record<string, string[]> = {
  Santiago: [
    'Santiago Centro',
    'Providencia',
    'Ñuñoa',
    'San Joaquín',
    'Recoleta',
    'Macul',
    'Quinta Normal',
    'Barrio República',
    'Barrio Universitario',
  ],
  Valparaíso: [
    'Cerro Alegre',
    'Cerro Concepción',
    'Playa Ancha',
    'El Plan',
    'Cerro Bellavista',
    'Cerro Barón',
  ],
  'Viña del Mar': [
    'Recreo',
    'Miraflores',
    'Santa Inés',
    'Poniente',
    'Plan de Viña',
    'Gómez Carreño',
    'Chorrillos',
  ],
  Concepción: [
    'Barrio Universitario',
    'Centro',
    'Collao',
    'Plaza Perú',
    'San Pedro de la Paz',
    'Lorenzo Arenas',
    'Agüita de la Perdiz',
  ],
  Valdivia: ['Isla Teja', 'Centro', 'Las Ánimas', 'Regional', 'Miraflores', 'Collico'],
  Temuco: ['Centro', 'Avenida Alemania', 'Pueblo Nuevo', 'Las Encinas', 'Dreves', 'Estación'],
  Antofagasta: ['Coviefi', 'Playa Blanca', 'Centro', 'Parque Inglés', 'Gran Vía', 'Brasil'],
  'La Serena': ['Centro', 'Colina El Pino', 'San Joaquín', 'La Pampa', 'El Milagro', 'La Florida'],
  Talca: ['Centro', 'San Miguel', 'Las Rastras', 'La Florida', 'Lircay'],
};

export const DEMO_USERS = {
  landlord: {
    email: 'propietario.demo@buscatunido.cl',
    password: 'Password123!',
    firstName: 'Propietario',
    lastName: 'Demo',
    phone: '+56912345678',
  },
  student: {
    email: 'estudiante.demo@uchile.cl',
    password: 'Password123!',
    firstName: 'Estudiante',
    lastName: 'Demo',
    phone: '+56987654321',
  },
} as const;
