import { ApiExtraModels, ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { type Prisma, ProposalStatus, ProposalType } from '@prisma/sql-client';
import { PaginationMetaDto } from '../../common/dto/pagination.dto.js';

export class ProposalUserDto {
  @ApiProperty({ type: String, example: '6659f8c123456789abcdef01' })
  id!: string;

  @ApiProperty({ type: String, example: 'Carlos' })
  firstName!: string;

  @ApiProperty({ type: String, example: 'Gómez' })
  lastName!: string;

  @ApiPropertyOptional({ type: String, example: 'carlos@uchile.cl' })
  email?: string;
}

export class ProposalResponseDto {
  @ApiProperty({ type: String, example: 'prop-123' })
  id!: string;

  @ApiProperty({ type: String, example: '6659f8c123456789abcdef01' })
  pensionId!: string;

  @ApiProperty({ type: String, example: '6659f8c123456789abcdef02' })
  submittedById!: string;

  @ApiProperty({
    enum: ProposalType,
    enumName: 'ProposalType',
    example: ProposalType.BASIC_INFO,
  })
  type!: ProposalType;

  @ApiProperty({
    enum: ProposalStatus,
    enumName: 'ProposalStatus',
    example: ProposalStatus.PENDING,
  })
  status!: ProposalStatus;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: { baseMonthlyPrice: 280000 },
  })
  proposedChanges!: Prisma.JsonValue;

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  appliedChanges!: Prisma.JsonValue;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'El dueño actualizó los precios.' })
  submissionNotes?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Verificado con el propietario.' })
  reviewNotes?: string | null;

  @ApiPropertyOptional({ type: () => ProposalUserDto })
  submittedBy?: ProposalUserDto;

  @ApiPropertyOptional({ type: () => ProposalUserDto, nullable: true })
  reviewedBy?: ProposalUserDto | null;

  @ApiProperty({ type: Date, example: '2026-03-01T00:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ type: Date, nullable: true })
  reviewedAt!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  reviewedById!: string | null;
}

export class ProposalPensionContextDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String })
  address!: string;

  @ApiProperty({ type: String })
  city!: string;
}

export class ModerationProposalResponseDto extends ProposalResponseDto {
  @ApiProperty({ type: () => ProposalPensionContextDto, nullable: true })
  pension!: ProposalPensionContextDto | null;
}

export class ProposalFieldDiffDto {
  @ApiProperty({ description: 'Current value of the field, or null when absent.' })
  current!: unknown;

  @ApiProperty({ description: 'Proposed value of the field.' })
  proposed!: unknown;
}

@ApiExtraModels(ProposalFieldDiffDto)
export class ProposalWithDiffResponseDto {
  @ApiProperty({ type: () => ModerationProposalResponseDto })
  proposal!: ModerationProposalResponseDto;

  @ApiProperty({
    type: 'object',
    additionalProperties: { $ref: getSchemaPath(ProposalFieldDiffDto) },
  })
  diff!: Record<string, ProposalFieldDiffDto>;
}

export class PaginatedProposalsResponseDto {
  @ApiProperty({ type: () => [ModerationProposalResponseDto] })
  items!: ModerationProposalResponseDto[];

  @ApiProperty({ type: () => PaginationMetaDto })
  pagination!: PaginationMetaDto;

  @ApiProperty({ type: Number, example: 5 })
  total!: number;

  @ApiProperty({ type: Number, example: 1 })
  page!: number;

  @ApiProperty({ type: Number, example: 20 })
  limit!: number;

  @ApiProperty({ type: Number, example: 1 })
  totalPages!: number;

  @ApiPropertyOptional({ type: Boolean, example: false })
  hasMore?: boolean;
}
