import bcrypt from 'bcryptjs';
import { readPublicStorageUrl } from '../storage-config.js';
import { loadStaticCatalogs, persistSeedDataset } from './db/mongo-loader.js';
import { generateBlueprintDataset } from './generators/faker-blueprint.js';
import { createPrismaClient, createSqlPrismaClient, resolveSeedScale } from './seed-utils.js';

const run = async (): Promise<void> => {
  const startTime = Date.now();
  const args = process.argv.slice(2);
  const scale = resolveSeedScale(args, process.env.SEED_SCALE);
  const syncCatalogs = args.includes('--sync-catalogs');
  const refreshOsm = args.includes('--refresh-osm');
  const storageBaseUrl = readPublicStorageUrl();
  const moderatorPassword = process.env.MODERATOR_PASSWORD?.trim();
  const moderatorEmail = process.env.PUBLIC_MODERATOR_EMAIL?.trim().toLowerCase();
  if (moderatorPassword && !moderatorEmail) {
    throw new Error('Set PUBLIC_MODERATOR_EMAIL when configuring MODERATOR_PASSWORD.');
  }
  const { prisma } = createPrismaClient();
  const { sqlPrisma } = createSqlPrismaClient();

  console.log(`=== Iniciando seed híbrido de BuscaTuNido (perfil ${scale}) ===`);

  try {
    const catalogs = await loadStaticCatalogs({
      syncCatalogs,
      refreshOsm,
    });

    console.log('--- Generando Blueprint Fáctico con Catálogo de Situaciones ---');
    const dataset = await generateBlueprintDataset(
      catalogs.validCities,
      catalogs.universityRecords,
      catalogs.amenityRecords,
      storageBaseUrl,
      scale,
    );
    const moderator =
      moderatorEmail && moderatorPassword
        ? {
            email: moderatorEmail,
            passwordHash: await bcrypt.hash(moderatorPassword, 10),
            firstName: process.env.PUBLIC_MODERATOR_FIRST_NAME?.trim() || 'Moderator',
            lastName: process.env.PUBLIC_MODERATOR_LAST_NAME?.trim() || 'Staff',
            isEmailVerified: true,
            role: 'MODERATOR' as const,
          }
        : undefined;
    if (moderator && dataset.users.some((user) => user.email === moderator.email)) {
      throw new Error('PUBLIC_MODERATOR_EMAIL conflicts with a generated seed user.');
    }

    console.log('--- Persistiendo dataset híbrido en PostgreSQL y MongoDB Atlas ---');
    await persistSeedDataset(dataset, catalogs, scale, prisma, sqlPrisma, moderator);

    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`=== Proceso de seeds híbrido completado exitosamente en ${elapsedSec}s ===`);
  } finally {
    await Promise.all([prisma.$disconnect(), sqlPrisma.$disconnect()]);
  }
};

run().catch((error: unknown) => {
  console.error('Error fatal durante la ejecución del seed:', error);
  process.exit(1);
});
