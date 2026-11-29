import bcrypt from 'bcryptjs';
import { readPublicStorageUrl } from '../storage-config.js';
import { loadStaticCatalogs, persistDatasetToMongo } from './db/mongo-loader.js';
import { generateBlueprintDataset } from './generators/faker-blueprint.js';
import { createPrismaClient, createSqlPrismaClient } from './seed-utils.js';

const run = async (): Promise<void> => {
  const startTime = Date.now();
  const syncCatalogs = process.argv.includes('--sync-catalogs');
  const refreshOsm = process.argv.includes('--refresh-osm');
  const storageBaseUrl = readPublicStorageUrl();
  const moderatorPassword = process.env.MODERATOR_PASSWORD?.trim();
  const moderatorEmail = process.env.PUBLIC_MODERATOR_EMAIL?.trim().toLowerCase();
  if (moderatorPassword && !moderatorEmail) {
    throw new Error('Set PUBLIC_MODERATOR_EMAIL when configuring MODERATOR_PASSWORD.');
  }
  const { prisma } = createPrismaClient();
  const { sqlPrisma } = createSqlPrismaClient();

  console.log('=== Iniciando Pipeline Modular de Seeds Híbrido (BuscaTuNido: SQL + NoSQL) ===');

  try {
    const { validCities, universityRecords, amenityRecords } = await loadStaticCatalogs({
      prisma,
      sqlPrisma,
      syncCatalogs,
      refreshOsm,
    });

    console.log('--- Generando Blueprint Fáctico con Catálogo de Situaciones ---');
    const dataset = await generateBlueprintDataset(
      validCities,
      universityRecords,
      amenityRecords,
      storageBaseUrl,
    );

    console.log('--- Persistiendo dataset híbrido en PostgreSQL y MongoDB Atlas ---');
    await persistDatasetToMongo(dataset, prisma, sqlPrisma);

    if (moderatorEmail && moderatorPassword) {
      await sqlPrisma.user.create({
        data: {
          email: moderatorEmail,
          passwordHash: await bcrypt.hash(moderatorPassword, 10),
          firstName: process.env.PUBLIC_MODERATOR_FIRST_NAME?.trim() || 'Moderator',
          lastName: process.env.PUBLIC_MODERATOR_LAST_NAME?.trim() || 'Staff',
          isEmailVerified: true,
          role: 'MODERATOR',
        },
      });
    }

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
