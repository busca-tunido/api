import { normalizeCityKey } from '../../common/utils/string.util.js';

export type CityCenter = {
  latitude: number;
  longitude: number;
};

export const CITY_CENTERS: Readonly<Record<string, CityCenter>> = {
  santiago: { latitude: -33.45694, longitude: -70.64827 },
  valparaiso: { latitude: -33.0462524, longitude: -71.6198042 },
  'vina del mar': { latitude: -33.02457, longitude: -71.55183 },
  concepcion: { latitude: -36.82699, longitude: -73.04977 },
  valdivia: { latitude: -39.81422, longitude: -73.24589 },
  temuco: { latitude: -38.73628, longitude: -72.59738 },
  antofagasta: { latitude: -23.65094, longitude: -70.39752 },
  'la serena': { latitude: -29.90591, longitude: -71.25014 },
  talca: { latitude: -35.4232, longitude: -71.64974 },
};

export function findCityCenter(city: string): CityCenter | undefined {
  return CITY_CENTERS[normalizeCityKey(city)];
}
