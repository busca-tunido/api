import type { PrismaClient } from '@prisma/client';
import type { Prisma as SqlPrisma, PrismaClient as SqlPrismaClient } from '@prisma/sql-client';
import { loadCampusPolygonCache, resolveUniversityCampuses } from '../../enrich-campus-areas.js';
import type { SeedScale } from '../config.js';
import {
  type AmenityRecord,
  type BlueprintDataset,
  createDeterministicObjectId,
  type UniversityRecord,
  type ValidatedCity,
} from '../generators/faker-blueprint.js';
import { generateModerationFixtures } from '../generators/moderation-fixtures.js';
import {
  AMENITY_DEFINITIONS,
  assignCityToUniversity,
  chunkArray,
  fetchAndValidateChileCities,
  fetchAndValidateUniversities,
  generateShortName,
} from '../seed-utils.js';

export type StaticCatalogData = {
  validCities: ValidatedCity[];
  universityRecords: UniversityRecord[];
  amenityRecords: AmenityRecord[];
  amenityData: SqlPrisma.AmenityCreateManyInput[];
  universityCreateRows: SqlPrisma.UniversityCreateManyInput[];
  emailDomainCreateRows: SqlPrisma.UniversityEmailDomainCreateManyInput[];
  campusAreaCreateRows: SqlPrisma.CampusAreaCreateManyInput[];
};

export type LoadCatalogOptions = {
  syncCatalogs?: boolean;
  refreshOsm?: boolean;
};

export const loadStaticCatalogs = async (
  options?: LoadCatalogOptions,
): Promise<StaticCatalogData> => {
  const amenityData = AMENITY_DEFINITIONS.map((def) => ({
    id: createDeterministicObjectId(`amenity-${def.slug}`),
    slug: def.slug,
    name: def.name,
    category: def.category,
    iconKey: def.iconKey,
    deletedAt: null,
  }));

  const amenityRecords: AmenityRecord[] = amenityData.map((a) => ({
    id: a.id,
    slug: a.slug,
    name: a.name,
    category: a.category,
  }));

  console.log('--- Obteniendo y validando ciudades y universidades chilenas ---');
  const [rawUniversities, rawCities] = await Promise.all([
    fetchAndValidateUniversities({ sync: options?.syncCatalogs }),
    fetchAndValidateChileCities({ sync: options?.syncCatalogs }),
  ]);

  const validCities = rawCities;

  const campusCache = options?.refreshOsm ? {} : loadCampusPolygonCache();
  const universityCreateRows: Array<{
    id: string;
    name: string;
    shortName: string | null;
    city: string;
    address: string;
    latitude: number;
    longitude: number;
    deletedAt: null;
  }> = [];

  const emailDomainCreateRows: Array<{
    id: string;
    universityId: string;
    domain: string;
  }> = [];
  const seenDomains = new Set<string>();

  const campusAreaCreateRows: Array<{
    id: string;
    universityId: string;
    name: string;
    acronym: string;
    centerLat: number;
    centerLng: number;
    polygon: SqlPrisma.InputJsonValue;
  }> = [];

  const universityRecords: UniversityRecord[] = [];

  for (let idx = 0; idx < rawUniversities.length; idx++) {
    const uni = rawUniversities[idx];
    const assignedCity = assignCityToUniversity(uni.name, validCities);
    const shortName = generateShortName(uni.name);
    const resolved = await resolveUniversityCampuses(
      {
        name: uni.name,
        shortName,
        latitude: assignedCity.latitude,
        longitude: assignedCity.longitude,
        city: assignedCity.city,
      },
      {
        refreshOsm: options?.refreshOsm,
        cache: campusCache,
      },
    );

    const id = `c${createDeterministicObjectId(`university-${idx}-${uni.name}`)}`;
    universityCreateRows.push({
      id,
      name: uni.name,
      shortName,
      city: assignedCity.city,
      address: `${assignedCity.city} Campus Principal`,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
      deletedAt: null,
    });

    const assignedDomains: string[] = [];
    for (const rawDomain of uni.domains) {
      const cleanDomain = rawDomain.toLowerCase().trim();
      if (cleanDomain && !seenDomains.has(cleanDomain)) {
        seenDomains.add(cleanDomain);
        assignedDomains.push(cleanDomain);
        emailDomainCreateRows.push({
          id: createDeterministicObjectId(`uni-domain-${id}-${cleanDomain}`),
          universityId: id,
          domain: cleanDomain,
        });
      }
    }

    for (let cIdx = 0; cIdx < resolved.campuses.length; cIdx++) {
      const campus = resolved.campuses[cIdx];
      campusAreaCreateRows.push({
        id: createDeterministicObjectId(`campus-${id}-${cIdx}-${campus.acronym}`),
        universityId: id,
        name: campus.name,
        acronym: campus.acronym,
        centerLat: campus.centerLat,
        centerLng: campus.centerLng,
        polygon: campus.polygon as unknown as SqlPrisma.InputJsonValue,
      });
    }

    universityRecords.push({
      id,
      name: uni.name,
      shortName,
      emailDomains: assignedDomains,
      city: assignedCity.city,
      latitude: resolved.latitude,
      longitude: resolved.longitude,
    });
  }

  return {
    validCities,
    universityRecords,
    amenityRecords,
    amenityData,
    universityCreateRows,
    emailDomainCreateRows,
    campusAreaCreateRows,
  };
};

export const persistSeedDataset = async (
  dataset: BlueprintDataset,
  catalogs: StaticCatalogData,
  scale: SeedScale,
  prisma: PrismaClient,
  sqlPrisma: SqlPrismaClient,
  moderator?: SqlPrisma.UserCreateManyInput,
): Promise<void> => {
  const { reports, proposals } = generateModerationFixtures(dataset, scale);
  const userRows = dataset.users.map((user) => ({
    id: user.id,
    email: user.email,
    passwordHash: user.passwordHash,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role,
    isEmailVerified: true,
    avatarUrl: user.avatarUrl,
    universityId: user.universityId,
    deletedAt: null,
  }));

  const allUserRows: SqlPrisma.UserCreateManyInput[] = moderator
    ? [...userRows, moderator]
    : userRows;
  console.log(`--- Reemplazando catálogos y ${allUserRows.length} usuarios en PostgreSQL ---`);
  await sqlPrisma.$transaction([
    sqlPrisma.report.deleteMany({}),
    sqlPrisma.pensionProposal.deleteMany({}),
    sqlPrisma.userFavorite.deleteMany({}),
    sqlPrisma.user.deleteMany({}),
    sqlPrisma.campusArea.deleteMany({}),
    sqlPrisma.universityEmailDomain.deleteMany({}),
    sqlPrisma.university.deleteMany({}),
    sqlPrisma.amenity.deleteMany({}),
    sqlPrisma.amenity.createMany({ data: catalogs.amenityData }),
    ...chunkArray(catalogs.universityCreateRows, 50).map((data) =>
      sqlPrisma.university.createMany({ data }),
    ),
    ...chunkArray(catalogs.emailDomainCreateRows, 100).map((data) =>
      sqlPrisma.universityEmailDomain.createMany({ data }),
    ),
    ...chunkArray(catalogs.campusAreaCreateRows, 100).map((data) =>
      sqlPrisma.campusArea.createMany({ data }),
    ),
    ...chunkArray(allUserRows, 100).map((data) => sqlPrisma.user.createMany({ data })),
  ]);

  console.log(`--- Reemplazando datos MongoDB con ${dataset.pensions.length} pensiones ---`);
  await prisma.review.deleteMany({});
  await prisma.pension.deleteMany({});
  const now = new Date();
  const pensionRows = dataset.pensions.map((pension) => ({
    id: pension.id,
    slug: pension.slug,
    title: pension.title,
    description: pension.description,
    address: pension.address,
    city: pension.city,
    neighborhood: pension.neighborhood,
    latitude: pension.latitude,
    longitude: pension.longitude,
    location: {
      type: 'Point',
      coordinates: [pension.longitude, pension.latitude],
    },
    contactName: pension.contactName,
    contactPhone: pension.contactPhone,
    contactWhatsapp: pension.contactWhatsapp,
    contactEmail: pension.contactEmail,
    baseMonthlyPrice: pension.baseMonthlyPrice,
    deposit: pension.deposit,
    currency: pension.currency,
    waterIncluded: pension.waterIncluded,
    electricityIncluded: pension.electricityIncluded,
    gasIncluded: pension.gasIncluded,
    internetIncluded: pension.internetIncluded,
    curfewTime: pension.curfewTime,
    guestsAllowed: pension.guestsAllowed,
    smokingAllowed: pension.smokingAllowed,
    petsAllowed: pension.petsAllowed,
    genderPreference: pension.genderPreference,
    quietHoursStart: pension.quietHoursStart,
    quietHoursEnd: pension.quietHoursEnd,
    verificationStatus: pension.verificationStatus,
    ratingAverage: pension.ratingAverage,
    ratingCount: pension.ratingCount,
    communityScore: pension.communityScore,
    isActive: true,
    landlordId: pension.landlordId,
    amenities: pension.amenities,
    deletedAt: null,
    rooms: pension.rooms.map((r) => ({
      id: r.id,
      roomNumber: r.roomNumber,
      title: r.title,
      description: r.description,
      type: r.type,
      monthlyPrice: r.monthlyPrice,
      deposit: r.deposit,
      hasPrivateBathroom: r.hasPrivateBathroom,
      totalBeds: r.totalBeds,
      availableBeds: r.availableBeds,
      isAvailable: r.isAvailable,
      isActive: r.isActive ?? true,
      images: r.images,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })),
    images: pension.images.map((img) => ({
      id: img.id,
      url: img.url,
      thumbnailUrl: img.thumbnailUrl,
      caption: img.caption,
      isFeatured: img.isFeatured,
      sortOrder: img.sortOrder,
      createdAt: now,
    })),
    nearbyUniversities: pension.nearbyUniversities.map((u) => ({
      universityId: u.universityId,
      name: u.name,
      shortName: u.shortName,
      distanceMeters: u.distanceMeters,
      walkingMinutes: u.walkingMinutes,
      transitMinutes: u.transitMinutes,
    })),
  }));

  for (const batch of chunkArray(pensionRows, 50)) {
    await prisma.pension.createMany({ data: batch });
  }

  const favoriteRows: Array<{ userId: string; pensionId: string }> = [];
  for (const user of dataset.users) {
    for (const pensionId of user.favoritePensionIds) {
      favoriteRows.push({ userId: user.id, pensionId });
    }
  }

  if (favoriteRows.length > 0) {
    console.log(`--- Persistiendo ${favoriteRows.length} favoritos en PostgreSQL ---`);
    for (const batch of chunkArray(favoriteRows, 200)) {
      await sqlPrisma.userFavorite.createMany({
        data: batch,
        skipDuplicates: true,
      });
    }
  }

  console.log(`--- Persistiendo ${dataset.reviews.length} reseñas en MongoDB ---`);
  const studentUserIds = dataset.users.filter((u) => u.role === 'STUDENT').map((u) => u.id);

  const reviewRows = dataset.reviews.map((review, idx) => {
    const sampleVotesCount = idx % 5;
    const helpfulUserIds: string[] = [];
    for (let v = 0; v < studentUserIds.length && helpfulUserIds.length < sampleVotesCount; v++) {
      const candidateId = studentUserIds[(idx + v) % studentUserIds.length];
      if (candidateId !== review.userId) {
        helpfulUserIds.push(candidateId);
      }
    }

    return {
      id: review.id,
      pensionId: review.pensionId,
      userId: review.userId,
      overallRating: review.overallRating,
      cleanlinessRating: review.cleanlinessRating,
      landlordRating: review.landlordRating,
      quietnessRating: review.quietnessRating,
      wifiRating: review.wifiRating,
      comment: review.comment,
      images: review.images,
      stayDurationCategory: review.stayDurationCategory,
      isResidentVerified: review.isResidentVerified,
      helpfulUserIds,
      stayStartDate: review.stayStartDate,
      stayEndDate: review.stayEndDate,
      exactStayDays: review.exactStayDays,
      deletedAt: null,
    };
  });

  for (const batch of chunkArray(reviewRows, 100)) {
    await prisma.review.createMany({ data: batch });
  }

  console.log(
    `--- Persistiendo ${reports.length} reportes y ${proposals.length} propuestas en PostgreSQL ---`,
  );
  await sqlPrisma.$transaction([
    ...chunkArray(reports, 100).map((data) => sqlPrisma.report.createMany({ data })),
    ...chunkArray(proposals, 100).map((data) => sqlPrisma.pensionProposal.createMany({ data })),
  ]);

  console.log('=== Inserción híbrida (PostgreSQL + MongoDB) finalizada con éxito ===');
};
