import { ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsOptional, Matches } from 'class-validator';
import { CreatePensionDto } from '../../pensions/dto/create-pension.dto.js';

export class ProposalChangesDto extends PartialType(
  PickType(CreatePensionDto, [
    'title',
    'description',
    'address',
    'city',
    'neighborhood',
    'baseMonthlyPrice',
    'deposit',
    'curfewTime',
    'quietHoursStart',
    'quietHoursEnd',
  ]),
  { skipNullProperties: false },
) {
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  waterIncluded?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  electricityIncluded?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  gasIncluded?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  internetIncluded?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  guestsAllowed?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  petsAllowed?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  smokingAllowed?: boolean;

  @ApiPropertyOptional({ type: [String], example: ['sala-estudio'] })
  @IsOptional()
  @IsArray()
  @Matches(/^[a-z0-9-]+$/, { each: true })
  amenitiesToAdd?: string[];

  @ApiPropertyOptional({ type: [String], example: ['lavanderia'] })
  @IsOptional()
  @IsArray()
  @Matches(/^[a-z0-9-]+$/, { each: true })
  amenitiesToRemove?: string[];
}
