import { ApiPropertyOptional } from '@nestjs/swagger';
import { ReportStatus } from '@prisma/sql-client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateReportDto {
  @ApiPropertyOptional({
    enum: ReportStatus,
    enumName: 'ReportStatus',
    example: ReportStatus.RESOLVED,
  })
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @ApiPropertyOptional({
    type: String,
    maxLength: 1000,
    example: 'Se contactó al arrendador y se corrigió el precio publicado.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  resolutionNotes?: string;
}
