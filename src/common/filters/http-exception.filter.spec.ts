import { type ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Prisma as MongoPrisma } from '@prisma/client';
import { Prisma as SqlPrisma } from '@prisma/sql-client';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ErrorEnvelope, HttpExceptionFilter } from './http-exception.filter.js';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockStatus: ReturnType<typeof vi.fn>;
  let mockSend: ReturnType<typeof vi.fn>;
  let mockHeader: ReturnType<typeof vi.fn>;
  let mockResponse: FastifyReply;
  let mockRequest: FastifyRequest;
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    mockSend = vi.fn();
    mockHeader = vi.fn().mockReturnThis();
    mockStatus = vi.fn().mockReturnValue({ send: mockSend });
    mockResponse = {
      status: mockStatus,
      header: mockHeader,
    } as unknown as FastifyReply;
    mockRequest = {
      url: '/test-endpoint',
    } as unknown as FastifyRequest;

    mockHost = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    } as unknown as ArgumentsHost;
  });

  it('should format a standard HttpException correctly', () => {
    const exception = new HttpException('Forbidden resource', HttpStatus.FORBIDDEN);
    filter.catch(exception, mockHost);

    expect(mockHeader).toHaveBeenCalledWith('Cache-Control', 'no-store, no-cache, must-revalidate');
    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: HttpStatus.FORBIDDEN,
        path: '/test-endpoint',
        message: 'Forbidden resource',
      }),
    );
  });

  it('should handle validation errors array in exception response', () => {
    const validationErrors = ['email must be an email', 'password is too short'];
    const exception = new HttpException(
      { message: validationErrors, error: 'Bad Request', statusCode: 400 },
      HttpStatus.BAD_REQUEST,
    );

    filter.catch(exception, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    const sentPayload = mockSend.mock.calls[0][0] as ErrorEnvelope;
    expect(sentPayload.success).toBe(false);
    expect(sentPayload.message).toBe('Validation failed');
    expect(sentPayload.errors).toEqual(validationErrors);
  });

  it('should handle unhandled native errors with 500 status', () => {
    const error = new Error('Database connection failed');
    filter.catch(error, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    const sentPayload = mockSend.mock.calls[0][0] as ErrorEnvelope;
    expect(sentPayload.success).toBe(false);
    expect(sentPayload.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(sentPayload.message).toBe('Internal server error');
  });

  it.each([
    [MongoPrisma.PrismaClientKnownRequestError, 'P2002', HttpStatus.CONFLICT, 'CONFLICT'],
    [SqlPrisma.PrismaClientKnownRequestError, 'P2025', HttpStatus.NOT_FOUND, 'NOT_FOUND'],
    [
      MongoPrisma.PrismaClientKnownRequestError,
      'P2023',
      HttpStatus.BAD_REQUEST,
      'VALIDATION_FAILED',
    ],
  ] as const)(
    'maps Prisma %s with code %s without exposing its details',
    (PrismaError, code, statusCode, errorCode) => {
      const privateDetail = 'internal query data';
      filter.catch(new PrismaError(privateDetail, { code, clientVersion: 'test' }), mockHost);

      expect(mockStatus).toHaveBeenCalledWith(statusCode);
      const payload = mockSend.mock.calls[0][0] as ErrorEnvelope;
      expect(payload.errorCode).toBe(errorCode);
      expect(JSON.stringify(payload)).not.toContain(privateDetail);
    },
  );

  it('passes the captcha challenge and retry interval through the rate-limit envelope', () => {
    filter.catch(
      new HttpException(
        { message: 'Too many requests', requiresCaptcha: true, retryAfterSeconds: 60 },
        HttpStatus.TOO_MANY_REQUESTS,
      ),
      mockHost,
    );

    expect(mockHeader).toHaveBeenCalledWith('Retry-After', '60');
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ requiresCaptcha: true, retryAfterSeconds: 60 }),
    );
  });
});
