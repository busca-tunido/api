import { describe, expect, it } from 'vitest';
import { CURATED_COUNTS, DEMO_USERS, SEED_PROFILES, type SeedScale } from '../config.js';
import { AMENITY_DEFINITIONS, fetchAndValidateChileCities, normalizeText } from '../seed-utils.js';
import type { DraftReview } from '../types.js';
import {
  type AmenityRecord,
  generateBlueprintDataset,
  MAX_REVIEW_IMAGES,
  type PensionMediaSource,
  selectReviewImagesForPension,
  type UniversityRecord,
} from './faker-blueprint.js';

describe('selectReviewImagesForPension', () => {
  const samplePension: PensionMediaSource = {
    images: [
      { url: 'https://cdn.example.com/houses/high/1.webp' },
      { url: 'https://cdn.example.com/houses/high/2.webp' },
      { url: 'https://cdn.example.com/houses/high/3.webp' },
    ],
    rooms: [
      { images: ['https://cdn.example.com/rooms/high/10.webp'] },
      {
        images: [
          'https://cdn.example.com/rooms/high/11.webp',
          'https://cdn.example.com/houses/high/2.webp',
        ],
      },
    ],
  };

  const allowedUrls = new Set([
    ...samplePension.images.map((i) => i.url),
    ...samplePension.rooms.flatMap((r) => r.images),
  ]);

  it('assigns 0 images to the majority of reviews and 1 to 3 images to the rest', () => {
    let emptyCount = 0;
    let oneCount = 0;
    let twoCount = 0;
    let threeCount = 0;

    for (let i = 0; i < 100; i++) {
      const imgs = selectReviewImagesForPension(samplePension, i);
      expect(imgs.length).toBeGreaterThanOrEqual(0);
      expect(imgs.length).toBeLessThanOrEqual(MAX_REVIEW_IMAGES);
      for (const url of imgs) {
        expect(allowedUrls.has(url)).toBe(true);
      }
      if (imgs.length === 0) emptyCount++;
      else if (imgs.length === 1) oneCount++;
      else if (imgs.length === 2) twoCount++;
      else if (imgs.length === 3) threeCount++;
    }

    expect(emptyCount).toBe(70);
    expect(oneCount).toBe(15);
    expect(twoCount).toBe(10);
    expect(threeCount).toBe(5);
  });

  it('caps assigned images to available unique pension and room images', () => {
    const minimalPension: PensionMediaSource = {
      images: [{ url: 'https://cdn.example.com/houses/mid/1.webp' }],
      rooms: [{ images: ['https://cdn.example.com/houses/mid/1.webp'] }],
    };

    const imgs = selectReviewImagesForPension(minimalPension, 19);
    expect(imgs).toEqual(['https://cdn.example.com/houses/mid/1.webp']);
  });

  it('returns empty array when pension and rooms have no images', () => {
    const emptyPension: PensionMediaSource = {
      images: [],
      rooms: [{ images: [] }],
    };

    expect(selectReviewImagesForPension(emptyPension, 19)).toEqual([]);
  });
});

const storageBaseUrl = 'https://media.example.test';
const universities: UniversityRecord[] = [
  {
    id: 'clnq4qf1b000008lb09rh84u9',
    name: 'Universidad de Chile',
    shortName: 'UCHILE',
    emailDomains: ['uchile.cl'],
    city: 'Santiago',
    latitude: -33.444,
    longitude: -70.65,
  },
  {
    id: 'clnq4qf1b000108lb09rh84u9',
    name: 'Universidad de Concepción',
    shortName: 'UDEC',
    emailDomains: ['udec.cl'],
    city: 'Concepción',
    latitude: -36.827,
    longitude: -73.037,
  },
  {
    id: 'clnq4qf1b000208lb09rh84u9',
    name: 'Universidad sin dominio disponible',
    shortName: null,
    emailDomains: [],
    city: 'Temuco',
    latitude: -38.736,
    longitude: -72.59,
  },
];
const amenities: AmenityRecord[] = AMENITY_DEFINITIONS.map((amenity) => ({
  ...amenity,
  id: amenity.slug,
}));
const sizes: Array<[SeedScale, number, number, number]> = [
  ['base', 400, 290, 400],
  ['variant', 1200, 800, 1050],
];

describe('generateBlueprintDataset', () => {
  it.each(sizes)(
    'generates %s with exact counts, valid cross-database references and varied fixtures',
    async (scale, pensionCount, landlordCount, studentCount) => {
      const cities = await fetchAndValidateChileCities();
      const dataset = await generateBlueprintDataset(
        cities,
        universities,
        amenities,
        storageBaseUrl,
        scale,
      );
      const landlords = dataset.users.filter((user) => user.role === 'LANDLORD');
      const students = dataset.users.filter((user) => user.role === 'STUDENT');
      expect(landlords).toHaveLength(landlordCount);
      expect(students).toHaveLength(studentCount);
      expect(dataset.pensions).toHaveLength(pensionCount);
      expect(new Set(dataset.users.map((user) => user.email)).size).toBe(dataset.users.length);
      expect(new Set(dataset.users.map((user) => user.id)).size).toBe(dataset.users.length);
      expect(dataset.users.every((user) => user.id.length <= 36)).toBe(true);
      expect(new Set(dataset.users.map((user) => user.passwordHash)).size).toBe(1);

      const studentIds = new Set(students.map((student) => student.id));
      const pensionIds = new Set(dataset.pensions.map((pension) => pension.id));
      expect(pensionIds.size).toBe(pensionCount);
      expect([...pensionIds].every((id) => /^[a-f0-9]{24}$/.test(id))).toBe(true);
      expect(new Set(dataset.pensions.map((pension) => pension.slug)).size).toBe(pensionCount);
      const favoriteLists = new Set<string>();
      for (const student of students) {
        expect(
          universities.find((university) => university.id === student.universityId)?.emailDomains,
        ).toContain(student.email.split('@')[1]);
        expect(new Set(student.favoritePensionIds).size).toBe(student.favoritePensionIds.length);
        expect(student.favoritePensionIds.every((id) => pensionIds.has(id))).toBe(true);
        favoriteLists.add([...student.favoritePensionIds].sort().join(','));
      }
      expect(favoriteLists.size).toBeGreaterThan(studentCount * 0.75);
      expect(new Set(students.map((student) => student.universityId)).size).toBe(2);
      expect(
        students.find((student) => student.email === DEMO_USERS.student.email)?.favoritePensionIds,
      ).toHaveLength(3);

      const reviewsByPension = new Map<string, DraftReview[]>();
      const reviewPairs = new Set<string>();
      const reviewIds = new Set<string>();
      for (const review of dataset.reviews) {
        const group = reviewsByPension.get(review.pensionId) ?? [];
        group.push(review);
        reviewsByPension.set(review.pensionId, group);
        reviewPairs.add(`${review.pensionId}:${review.userId}`);
        reviewIds.add(review.id);
        expect(review.id).toMatch(/^[a-f0-9]{24}$/);
        expect(pensionIds.has(review.pensionId) && studentIds.has(review.userId)).toBe(true);
        expect((+review.stayEndDate - +review.stayStartDate) / 86_400_000).toBe(
          review.exactStayDays,
        );
        expect(+review.stayEndDate).toBeLessThanOrEqual(Date.now());
        expect(review.images.length).toBeLessThanOrEqual(MAX_REVIEW_IMAGES);
      }
      expect(reviewPairs.size).toBe(dataset.reviews.length);
      expect(reviewIds.size).toBe(dataset.reviews.length);
      expect(new Set(dataset.reviews.map((review) => review.stayDurationCategory))).toEqual(
        new Set(['FEW_DAYS', 'FEW_WEEKS', 'ONE_SEMESTER', 'ONE_YEAR', 'MORE_THAN_A_YEAR']),
      );
      expect(new Set(dataset.reviews.map((review) => review.exactStayDays)).size).toBeGreaterThan(
        5,
      );
      expect(new Set(dataset.reviews.map((review) => review.images.length))).toEqual(
        new Set([0, 1, 2, 3]),
      );

      const holdings = new Map<string, number>();
      const citiesByPension = new Map<string, number>();
      for (const pension of dataset.pensions) {
        holdings.set(pension.landlordId, (holdings.get(pension.landlordId) ?? 0) + 1);
        const city = normalizeText(pension.city);
        citiesByPension.set(city, (citiesByPension.get(city) ?? 0) + 1);

        const photos = [
          ...pension.images.map((image) => image.url),
          ...pension.rooms.flatMap((room) => room.images),
        ];
        expect(pension.images.length).toBeLessThanOrEqual(12);
        expect(pension.rooms.every((room) => room.images.length <= 5)).toBe(true);
        expect(photos).toHaveLength(12);
        expect(new Set(photos).size).toBe(12);
        expect(photos.every((url) => url.startsWith(`${storageBaseUrl}/v1/shared/curated/`))).toBe(
          true,
        );
        for (const url of photos) {
          const asset =
            /^\/(?:v1\/shared\/curated)\/(houses|rooms)\/(high|mid|budget)\/(\d+)\.webp$/.exec(
              new URL(url).pathname,
            );
          expect(asset).not.toBeNull();
          if (!asset) continue;
          const kind = asset[1] === 'houses' ? 'houses' : 'rooms';
          const tier = asset[2] === 'high' ? 'high' : asset[2] === 'mid' ? 'mid' : 'budget';
          expect(Number(asset[3])).toBeGreaterThan(0);
          expect(Number(asset[3])).toBeLessThanOrEqual(CURATED_COUNTS[kind][tier]);
        }

        const reviews = reviewsByPension.get(pension.id) ?? [];
        const count = reviews.length;
        const average = count
          ? Number(
              (reviews.reduce((sum, review) => sum + review.overallRating, 0) / count).toFixed(2),
            )
          : 0;
        const score = count
          ? Math.round(((count * average + 3 * 3.5) / (count + 3)) * 200) / 10
          : 0;
        expect(pension.ratingCount).toBe(count);
        expect(pension.ratingAverage).toBe(average);
        expect(pension.communityScore).toBe(score);
      }

      expect(holdings.size).toBe(landlordCount);
      expect(
        [...holdings.keys()].every((id) => landlords.some((landlord) => landlord.id === id)),
      ).toBe(true);
      const demoLandlord = landlords.find(
        (landlord) => landlord.email === DEMO_USERS.landlord.email,
      );
      expect(demoLandlord && holdings.get(demoLandlord.id)).toBe(3);
      expect(new Set(holdings.values())).toEqual(new Set([1, 2, 3]));
      const primaryTargets = Object.entries(SEED_PROFILES[scale].cityTargets);
      for (const [name, count] of primaryTargets) {
        expect(citiesByPension.get(normalizeText(name))).toBe(count);
      }
      expect(citiesByPension.size).toBeGreaterThan(primaryTargets.length);
    },
  );

  it('fails explicitly when the required cities are unavailable', async () => {
    await expect(
      generateBlueprintDataset([], universities, amenities, storageBaseUrl),
    ).rejects.toThrow(/Missing primary seed cities/);
  });
});
