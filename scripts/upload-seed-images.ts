import fs from 'node:fs/promises';
import path from 'node:path';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';

import { createScriptStorage, readPublicStorageUrl } from './storage-config.js';

type ImageEntry = {
  file: string;
  key: string;
};

const IMAGES: ImageEntry[] = [
  { file: 'room_single_classic_1789520147947.jpg', key: 'room-single-classic.webp' },
  { file: 'room_shared_double_1789520203689.jpg', key: 'room-shared-double.webp' },
  { file: 'room_single_minimalist_1789520285669.jpg', key: 'room-single-minimalist.webp' },
  { file: 'room_studio_compact_1789520359014.jpg', key: 'room-studio-compact.webp' },
  { file: 'room_attic_cozy_1789520435918.jpg', key: 'room-attic-cozy.webp' },
  { file: 'room_spacious_balcony_1789520451934.jpg', key: 'room-spacious-balcony.webp' },
  { file: 'student_studio_room_1789518824165.jpg', key: 'room-studio-modern.webp' },
  { file: 'student_single_room_1789518061517.jpg', key: 'room-single-cozy.webp' },
];

const run = async (): Promise<void> => {
  const baseDir = process.argv[2];
  if (!baseDir) {
    throw new Error('Supply the directory containing the source images as the first argument.');
  }
  const { bucket, client } = createScriptStorage();
  const publicBaseUrl = readPublicStorageUrl();
  const uploadedUrls: string[] = [];

  for (const img of IMAGES) {
    const filePath = path.join(baseDir, img.file);
    const rawBuffer = await fs.readFile(filePath);

    const webpBuffer = await sharp(rawBuffer)
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: img.key,
        Body: webpBuffer,
        ContentType: 'image/webp',
      }),
    );

    const publicUrl = `${publicBaseUrl}/${img.key}`;
    console.log(`Uploaded ${img.key} -> ${publicUrl}`);
    uploadedUrls.push(publicUrl);
  }

  console.log('\nAll URLs:');
  console.log(JSON.stringify(uploadedUrls, null, 2));
};

run().catch((err: unknown) => {
  console.error('Upload failed:', err);
  process.exit(1);
});
