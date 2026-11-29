import { ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { IsArray, IsOptional, Matches } from 'class-validator';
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
    'waterIncluded',
    'electricityIncluded',
    'gasIncluded',
    'internetIncluded',
    'curfewTime',
    'quietHoursStart',
    'quietHoursEnd',
    'guestsAllowed',
    'petsAllowed',
    'smokingAllowed',
  ]),
  { skipNullProperties: false },
) {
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
