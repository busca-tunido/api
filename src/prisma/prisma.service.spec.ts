import { Test, type TestingModule } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { SOFT_DELETE_MODELS } from './prisma.extension.js';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  it('should be defined and expose soft delete models', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile();

    const service = module.get<PrismaService>(PrismaService);
    expect(service).toBeDefined();
    expect(typeof service.pension.findMany).toBe('function');
    expect(typeof service.review.findMany).toBe('function');
  });

  it('should include all required MongoDB domain models in SOFT_DELETE_MODELS', () => {
    expect(SOFT_DELETE_MODELS.has('Pension')).toBe(true);
    expect(SOFT_DELETE_MODELS.has('Review')).toBe(true);
    expect(SOFT_DELETE_MODELS.has('User')).toBe(false);
    expect(SOFT_DELETE_MODELS.has('University')).toBe(false);
  });

  it('should have lifecycle hooks defined', async () => {
    const service = new PrismaService();
    expect(typeof service.onModuleInit).toBe('function');
    expect(typeof service.onModuleDestroy).toBe('function');

    const connectSpy = vi.spyOn(service, '$connect').mockResolvedValue(undefined);
    const disconnectSpy = vi.spyOn(service, '$disconnect').mockResolvedValue(undefined);
    vi.stubEnv('SKIP_DB_CONNECT', 'false');
    try {
      await service.onModuleInit();
      await service.onModuleDestroy();
      expect(connectSpy).toHaveBeenCalled();
      expect(disconnectSpy).toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('should return null immediately for invalid 24-hex ObjectId in findUnique without calling database', async () => {
    const service = new PrismaService();
    const result = await service.pension.findUnique({
      where: { id: 'invalid-id' },
    });
    expect(result).toBeNull();
  });
});
