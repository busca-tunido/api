import { describe, expect, it } from 'vitest';
import { createOpenApiDocument } from '../src/common/openapi/openapi.js';
import { createTestApp } from './test-utils.js';

describe('Generate OpenAPI', () => {
  it('should expose the registered API routes in the shared document', async () => {
    const app = await createTestApp();

    try {
      const document = createOpenApiDocument(app);
      expect(document.openapi).toBeDefined();
      expect(document.info.title).toBe('BuscaTuNido API');
      expect(document.paths['/auth/login']?.post).toBeDefined();
      expect(document.paths['/pensions']?.get).toBeDefined();
    } finally {
      await app.close();
    }
  }, 30000);
});
