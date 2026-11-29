import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/sql-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SanitizedUser } from '../auth/types/auth.types.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SqlPrismaService } from '../sql-prisma/sql-prisma.service.js';
import { ReviewsService } from './reviews.service.js';

type MockPrismaService = {
  review: {
    count: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    aggregate: ReturnType<typeof vi.fn>;
  };
  pension: {
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
};

type MockSqlPrismaService = {
  user: {
    findMany: ReturnType<typeof vi.fn>;
  };
};

describe('ReviewsService', () => {
  let service: ReviewsService;
  let mockPrisma: MockPrismaService;
  let mockSqlPrisma: MockSqlPrismaService;

  const mockStudent: SanitizedUser = {
    id: 'student-1',
    email: 'student@uchile.cl',
    firstName: 'Matías',
    lastName: 'Rojas',
    phone: null,
    avatarUrl: null,
    role: Role.STUDENT,
    isEmailVerified: true,
    universityId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockOtherUser: SanitizedUser = {
    id: 'other-user',
    email: 'other@uchile.cl',
    firstName: 'Pedro',
    lastName: 'Gómez',
    phone: null,
    avatarUrl: null,
    role: Role.STUDENT,
    isEmailVerified: true,
    universityId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      review: {
        count: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        aggregate: vi.fn(),
      },
      pension: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
    };

    mockSqlPrisma = {
      user: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };

    service = new ReviewsService(
      mockPrisma as unknown as PrismaService,
      mockSqlPrisma as unknown as SqlPrismaService,
    );
  });

  describe('findByPension', () => {
    it('should return list of reviews with helpfulCount, userVoted, and summary', async () => {
      mockPrisma.review.count.mockResolvedValue(1);
      mockPrisma.review.findMany.mockResolvedValue([
        {
          id: '6659f8c123456789abcdef02',
          userId: 'student-1',
          overallRating: 5,
          cleanlinessRating: 5,
          landlordRating: 4,
          quietnessRating: 5,
          wifiRating: 4,
          images: ['https://cdn.example.com/r1.webp'],
          helpfulUserIds: ['student-1'],
        },
      ]);
      mockSqlPrisma.user.findMany.mockResolvedValue([
        {
          id: 'student-1',
          firstName: 'Matías',
          lastName: 'Rojas',
          avatarUrl: null,
          university: { shortName: 'UCH', name: 'Universidad de Chile' },
        },
      ]);

      const result = await service.findByPension(
        '6659f8c123456789abcdef01',
        undefined,
        'student-1',
      );
      expect(result.items).toHaveLength(1);
      expect((result.items[0] as { helpfulCount: number; userVoted?: boolean }).helpfulCount).toBe(
        1,
      );
      expect((result.items[0] as { userVoted?: boolean }).userVoted).toBe(true);
      expect((result.items[0] as { user: { id: string } | null }).user).toEqual({
        id: 'student-1',
        firstName: 'Matías',
        lastName: 'Rojas',
        avatarUrl: null,
        university: { shortName: 'UCH', name: 'Universidad de Chile' },
      });
      expect(mockSqlPrisma.user.findMany).toHaveBeenCalledTimes(1);
      expect(mockSqlPrisma.user.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['student-1'] } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatarUrl: true,
          university: { select: { shortName: true, name: true } },
        },
      });
      expect(result.pagination.total).toBe(1);
      expect(result.summary).toEqual({
        totalReviews: 1,
        averageRating: 5,
        withPhotosCount: 1,
        starDistribution: { 5: 1, 4: 0, 3: 0, 2: 0, 1: 0 },
        categoryAverages: { cleanliness: 5, landlord: 4, quietness: 5, wifi: 4 },
      });
    });

    it('should batch hydrate unique userIds in a single SQL query without N+1', async () => {
      mockPrisma.review.count.mockResolvedValue(2);
      mockPrisma.review.findMany.mockResolvedValue([
        {
          id: '6659f8c123456789abcdef02',
          userId: 'student-1',
          overallRating: 5,
          cleanlinessRating: null,
          landlordRating: null,
          quietnessRating: null,
          wifiRating: null,
          images: [],
          helpfulUserIds: [],
        },
        {
          id: 'rev-2',
          userId: 'student-1',
          overallRating: 4,
          cleanlinessRating: null,
          landlordRating: null,
          quietnessRating: null,
          wifiRating: null,
          images: [],
          helpfulUserIds: [],
        },
      ]);
      mockSqlPrisma.user.findMany.mockResolvedValue([
        {
          id: 'student-1',
          firstName: 'Matías',
          lastName: 'Rojas',
          avatarUrl: null,
          university: null,
        },
      ]);

      const result = await service.findByPension('6659f8c123456789abcdef01');
      expect(mockSqlPrisma.user.findMany).toHaveBeenCalledTimes(1);
      expect(mockSqlPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: ['student-1'] } } }),
      );
      expect(result.items).toHaveLength(2);
    });
  });

  describe('create', () => {
    it('should create review and recalculate pension rating', async () => {
      mockPrisma.pension.findUnique.mockResolvedValue({ id: '6659f8c123456789abcdef01' });
      mockPrisma.review.findFirst.mockResolvedValue(null);
      mockPrisma.review.create.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        overallRating: 5,
        pensionId: '6659f8c123456789abcdef01',
      });
      mockPrisma.review.aggregate.mockResolvedValue({
        _avg: { overallRating: 5 },
        _count: { id: 1 },
      });
      mockPrisma.pension.update.mockResolvedValue({ id: '6659f8c123456789abcdef01' });

      const result = await service.create(
        '6659f8c123456789abcdef01',
        {
          overallRating: 5,
          comment: 'Excelente pensión',
        },
        mockStudent,
      );

      expect((result as { id: string }).id).toBe('6659f8c123456789abcdef02');
      expect(mockPrisma.pension.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: '6659f8c123456789abcdef01' },
          data: expect.objectContaining({
            ratingAverage: 5,
            ratingCount: 1,
            communityScore: expect.any(Number),
          }),
        }),
      );
    });

    it('should throw ConflictException if user already reviewed', async () => {
      mockPrisma.pension.findUnique.mockResolvedValue({ id: '6659f8c123456789abcdef01' });
      mockPrisma.review.findFirst.mockResolvedValue({ id: 'rev-existing' });

      await expect(
        service.create(
          '6659f8c123456789abcdef01',
          { overallRating: 4, comment: 'Repetido' },
          mockStudent,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('update', () => {
    it('should allow author to update review and recompute rating', async () => {
      mockPrisma.review.findUnique.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        userId: 'student-1',
        pensionId: '6659f8c123456789abcdef01',
      });
      mockPrisma.review.update.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        overallRating: 4,
      });
      mockPrisma.review.aggregate.mockResolvedValue({
        _avg: { overallRating: 4 },
        _count: { id: 1 },
      });
      mockPrisma.pension.update.mockResolvedValue({ id: '6659f8c123456789abcdef01' });

      const result = await service.update(
        '6659f8c123456789abcdef02',
        { overallRating: 4 },
        mockStudent,
      );
      expect((result as { overallRating: number }).overallRating).toBe(4);
      expect(mockPrisma.pension.update).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user is not author', async () => {
      mockPrisma.review.findUnique.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        userId: 'student-1',
        pensionId: '6659f8c123456789abcdef01',
      });

      await expect(
        service.update('6659f8c123456789abcdef02', { overallRating: 3 }, mockOtherUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('delete', () => {
    it('should allow author to delete review', async () => {
      mockPrisma.review.findUnique.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        userId: 'student-1',
        pensionId: '6659f8c123456789abcdef01',
      });
      mockPrisma.review.update.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        deletedAt: new Date(),
      });
      mockPrisma.review.aggregate.mockResolvedValue({
        _avg: { overallRating: null },
        _count: { id: 0 },
      });
      mockPrisma.pension.update.mockResolvedValue({ id: '6659f8c123456789abcdef01' });

      const result = await service.delete('6659f8c123456789abcdef02', mockStudent);
      expect(result.deleted).toBe(true);
      expect(mockPrisma.pension.update).toHaveBeenCalled();
    });
  });

  describe('voteHelpful', () => {
    it('should add userId to helpfulUserIds when not previously voted', async () => {
      mockPrisma.review.findFirst.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        helpfulUserIds: [],
      });
      mockPrisma.review.update.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        helpfulUserIds: ['student-1'],
      });

      const result = await service.voteHelpful('6659f8c123456789abcdef02', 'student-1');
      expect(result).toEqual({ helpfulCount: 1, voted: true });
      expect(mockPrisma.review.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: '6659f8c123456789abcdef02' },
          data: {
            helpfulUserIds: { set: ['student-1'] },
          },
        }),
      );
    });

    it('should remove userId from helpfulUserIds when already voted', async () => {
      mockPrisma.review.findFirst.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        helpfulUserIds: ['student-1'],
      });
      mockPrisma.review.update.mockResolvedValue({
        id: '6659f8c123456789abcdef02',
        helpfulUserIds: [],
      });

      const result = await service.voteHelpful('6659f8c123456789abcdef02', 'student-1');
      expect(result).toEqual({ helpfulCount: 0, voted: false });
      expect(mockPrisma.review.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: '6659f8c123456789abcdef02' },
          data: {
            helpfulUserIds: { set: [] },
          },
        }),
      );
    });
  });

  describe('findUserHelpfulVotes', () => {
    it('should return list of reviewIds voted by user', async () => {
      mockPrisma.review.findMany.mockResolvedValue([
        { id: '6659f8c123456789abcdef02' },
        { id: 'rev-2' },
      ]);

      const result = await service.findUserHelpfulVotes('student-1');
      expect(result).toEqual({ reviewIds: ['6659f8c123456789abcdef02', 'rev-2'] });
    });
  });
});
