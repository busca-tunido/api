import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ProposalChangesDto } from './proposal-changes.dto.js';

export enum ReviewAction {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
  MODIFY_AND_APPROVE = 'MODIFY_AND_APPROVE',
}

export class ReviewProposalDto {
  @ApiProperty({
    enum: ReviewAction,
    enumName: 'ReviewAction',
    example: ReviewAction.APPROVE,
  })
  @IsIn([ReviewAction.APPROVE, ReviewAction.REJECT, ReviewAction.MODIFY_AND_APPROVE])
  action!: ReviewAction;

  @ApiPropertyOptional({
    example: 'Cambios validados telefónicamente.',
    description: 'Required when action is REJECT',
    maxLength: 1000,
  })
  @ValidateIf(
    (dto: ReviewProposalDto, value: unknown) =>
      dto.action === ReviewAction.REJECT || value !== undefined,
  )
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  reviewNotes?: string;

  @ApiPropertyOptional({
    type: ProposalChangesDto,
    example: { curfewTime: '23:30' },
    description: 'Subset or override of changes to apply when action is MODIFY_AND_APPROVE',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ProposalChangesDto)
  modifiedChanges?: ProposalChangesDto;
}
