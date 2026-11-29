import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { createOpenApiDocument } from '../dist/common/openapi/openapi.js';

async function exportOpenApi(): Promise<void> {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    SKIP_DB_CONNECT: 'true',
    PUBLIC_PORT: '3000',
    DATABASE_URL: 'mongodb://127.0.0.1:27017/openapi',
    JWT_SECRET: 'openapi-metadata-only',
    PUBLIC_JWT_EXPIRATION: '7d',
    PUBLIC_CORS_ORIGIN: 'http://127.0.0.1:3000',
  });

  const { AppModule } = await import('../dist/app.module.js');
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), {
    logger: false,
    abortOnError: false,
  });

  try {
    const document = createOpenApiDocument(app);
    const outputPath = path.resolve(import.meta.dirname, '../../web/src/lib/openapi.json');
    await fs.writeFile(outputPath, JSON.stringify(document, null, 2), 'utf-8');
  } finally {
    await app.close();
  }
}

await exportOpenApi();
