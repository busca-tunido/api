import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const swaggerDescription = [
    'Backend REST API de **BuscaTuNido** con arquitectura híbrida de persistencia políglota:',
    '- **PostgreSQL (SQL — Neon)**: `users`, `universities`, `university_email_domains`, `campus_areas`, `user_favorites`, `amenities`, `reports` y `pension_proposals`.',
    '- **MongoDB Atlas (NoSQL)**: `pensions` (con subdocumentos `rooms`, `images`, `nearbyUniversities` y `location` GeoJSON) y `reviews`.',
    '',
    '### Autenticación y Autorización',
    '- Lectura pública sin token: `/pensions`, `/universities`, `/cities`, `/pensions/:id/reviews`, `/health`.',
    '- Escritura, favoritos, reseñas, reportes, propuestas y gestión: JWT Bearer (`JwtAuthGuard`) y control de roles RBAC (`STUDENT`, `LANDLORD`, `MODERATOR`, `ADMIN`).',
    '',
    '### Formato de Respuesta y Errores',
    '- Todas las respuestas exitosas usan sobre estándar `{ success, statusCode, data, timestamp }` y errores `{ success: false, statusCode, errorCode, message, path, timestamp }`.',
    '- Códigos estándar: `400` (validación DTO), `401` (JWT inválido/ausente), `403` (rol/propiedad), `404` (recurso inexistente), `413` (archivo demasiado grande), `409` (conflicto de unicidad), `429` (rate-limit).',
    '',
    '### Límites, Cuotas y Seguridad',
    '- Rate limit global: `120 req/min` por IP (y cuota dedicada para fallback multipart `/uploads/images`).',
    '- Subida directa S3/R2 (`/uploads/presign` + `/uploads/verify`): máximo `2 MB` WebP principal, `300 KB` miniatura, verificación de magic bytes `RIFF/WEBP`, `12` fotos máx. por pensión, `5` por habitación, `3` por reseña.',
    '- Seguridad: `Helmet`, CORS restringido, `ValidationPipe` (`whitelist + forbidNonWhitelisted`), validación `IsSafeImageUrl` y hashes `bcrypt`.',
  ].join('\n');

  const swaggerConfig = new DocumentBuilder()
    .setTitle('BuscaTuNido API')
    .setDescription(swaggerDescription)
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  return SwaggerModule.createDocument(app, swaggerConfig);
}
