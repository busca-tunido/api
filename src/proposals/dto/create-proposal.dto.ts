import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProposalType } from '@prisma/sql-client';
import { Type } from 'class-transformer';
import { IsEnum, IsObject, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { ProposalChangesDto } from './proposal-changes.dto.js';

export class CreateProposalDto {
  @ApiProperty({
    enum: ProposalType,
    enumName: 'ProposalType',
    default: ProposalType.BASIC_INFO,
  })
  @IsEnum(ProposalType)
  type!: ProposalType;

  @ApiProperty({
    type: ProposalChangesDto,
    example: {
      curfewTime: '23:30',
      quietHoursStart: '22:00',
      amenitiesToAdd: ['sala-estudio'],
      amenitiesToRemove: [],
    },
    description: 'Object with proposed field corrections or amenities diff',
  })
  @IsObject()
  @ValidateNested()
  @Type(() => ProposalChangesDto)
  proposedChanges!: ProposalChangesDto;

  @ApiPropertyOptional({ example: 'Actualización tras consulta presencial.', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Las notas de la sugerencia no pueden superar los 500 caracteres' })
  submissionNotes?: string;
}
