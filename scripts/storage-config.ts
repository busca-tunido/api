import { existsSync } from 'node:fs';
import { S3Client } from '@aws-sdk/client-s3';

function loadStorageEnvironment(): void {
  if (existsSync('.env')) {
    process.loadEnvFile();
  }
}

export function readPublicStorageUrl(): string {
  loadStorageEnvironment();

  const baseUrl = (
    process.env.PUBLIC_STORAGE_BASE_URL ||
    process.env.PUBLIC_NEON_STORAGE_BASE_URL ||
    process.env.NEON_STORAGE_PUBLIC_BASE_URL
  )?.trim();
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    throw new Error('PUBLIC_STORAGE_BASE_URL must be a public HTTP(S) URL.');
  }

  return baseUrl.replace(/\/+$/, '');
}

export function createScriptStorage(): { bucket: string; client: S3Client; endpoint: string } {
  loadStorageEnvironment();

  const endpoint =
    process.env.S3_ENDPOINT ||
    process.env.PUBLIC_AWS_ENDPOINT_URL_S3 ||
    process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error('Configure S3_ENDPOINT, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY.');
  }

  const region =
    process.env.S3_REGION || process.env.PUBLIC_AWS_REGION || process.env.AWS_REGION || 'auto';
  const bucket =
    process.env.S3_BUCKET ||
    process.env.PUBLIC_STORAGE_BUCKET ||
    process.env.STORAGE_BUCKET ||
    'uploads';
  const client = new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });

  return { bucket, client, endpoint };
}
