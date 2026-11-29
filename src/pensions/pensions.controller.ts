import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/sql-client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { SanitizedUser } from '../auth/types/auth.types.js';
import {
  ApiEnvelopeResponse,
  ApiStandardErrors,
} from '../common/decorators/api-envelope-response.decorator.js';
import {
  CacheControl,
  CacheControlInterceptor,
} from '../common/interceptors/cache-control.interceptor.js';
import { CreatePensionDto } from './dto/create-pension.dto.js';
import { FilterPensionsDto } from './dto/filter-pensions.dto.js';
import {
  CitySummaryResponseDto,
  DeleteResultResponseDto,
  PaginatedPensionsResponseDto,
  PensionAmenityCatalogItemDto,
  PensionItemResponseDto,
  PriceHistogramResponseDto,
} from './dto/pension-response.dto.js';
import { UpdatePensionDto } from './dto/update-pension.dto.js';
import { type CitySummaryItem, PensionsService, type PriceHistogram } from './pensions.service.js';

@ApiTags('Pensions')
@Controller('pensions')
export class PensionsController {
  constructor(private readonly pensionsService: PensionsService) {}

  @Get()
  @UseInterceptors(CacheControlInterceptor)
  @CacheControl(60, 300)
  @ApiOperation({ summary: 'List pensions with filtering and pagination' })
  @ApiEnvelopeResponse(PaginatedPensionsResponseDto, {
    status: 200,
    description: 'Paginated list of pensions',
  })
  @ApiStandardErrors([400, 500])
  async findAll(@Query() filter: FilterPensionsDto): ReturnType<PensionsService['findAll']> {
    return this.pensionsService.findAll(filter);
  }

  @Get('price-histogram')
  @UseInterceptors(CacheControlInterceptor)
  @CacheControl(300, 900)
  @ApiOperation({ summary: 'Get price distribution histogram for pensions' })
  @ApiEnvelopeResponse(PriceHistogramResponseDto, {
    status: 200,
    description: 'Price distribution histogram with 28 bins',
  })
  @ApiStandardErrors([400, 500])
  async getPriceHistogram(@Query() query: FilterPensionsDto): Promise<PriceHistogram> {
    return this.pensionsService.getPriceHistogram(query);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.LANDLORD, Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List pensions owned by authenticated landlord' })
  @ApiEnvelopeResponse(PensionItemResponseDto, {
    status: 200,
    isArray: true,
    description: 'List of pensions owned by landlord',
  })
  @ApiStandardErrors([401, 403, 500])
  async getMine(@CurrentUser('id') userId: string): ReturnType<PensionsService['findMine']> {
    return this.pensionsService.findMine(userId);
  }

  @Get('cities')
  @UseInterceptors(CacheControlInterceptor)
  @CacheControl(300, 1800)
  @ApiOperation({
    summary: 'List all cities with absolute pension counts and coordinates',
    deprecated: true,
  })
  @ApiEnvelopeResponse(CitySummaryResponseDto, {
    status: 200,
    isArray: true,
    description: 'List of cities with absolute pension counts',
  })
  @ApiStandardErrors([500])
  async getCities(): Promise<CitySummaryItem[]> {
    return this.pensionsService.getCitiesSummary();
  }

  @Get('amenities')
  @UseInterceptors(CacheControlInterceptor)
  @CacheControl(86400, 604800)
  @ApiOperation({ summary: 'List all available pension amenities catalog' })
  @ApiEnvelopeResponse(PensionAmenityCatalogItemDto, {
    status: 200,
    isArray: true,
    description: 'List of all pension amenities grouped by category',
  })
  @ApiStandardErrors([500])
  async getAmenities(): Promise<PensionAmenityCatalogItemDto[]> {
    return this.pensionsService.getAmenitiesCatalog();
  }

  @Get(':idOrSlug')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get pension detail by ID or Slug' })
  @ApiParam({ name: 'idOrSlug', type: String, description: 'Pension ID or friendly URL slug' })
  @ApiEnvelopeResponse(PensionItemResponseDto, {
    status: 200,
    description: 'Pension detailed information',
  })
  @ApiStandardErrors([404, 500])
  async findOne(
    @Param('idOrSlug') idOrSlug: string,
    @CurrentUser() user?: SanitizedUser,
  ): ReturnType<PensionsService['findBySlugOrId']> {
    return this.pensionsService.findBySlugOrId(idOrSlug, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.LANDLORD, Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new pension (Landlord or Admin)' })
  @ApiEnvelopeResponse(PensionItemResponseDto, {
    status: 201,
    description: 'Pension created successfully',
  })
  @ApiStandardErrors([400, 401, 403, 500])
  async create(
    @Body() dto: CreatePensionDto,
    @CurrentUser() user: SanitizedUser,
  ): ReturnType<PensionsService['create']> {
    return this.pensionsService.create(dto, user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update pension details (Owner or Admin)' })
  @ApiParam({ name: 'id', type: String, description: 'Pension ID' })
  @ApiEnvelopeResponse(PensionItemResponseDto, {
    status: 200,
    description: 'Pension updated successfully',
  })
  @ApiStandardErrors([400, 401, 403, 404, 500])
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePensionDto,
    @CurrentUser() user: SanitizedUser,
  ): ReturnType<PensionsService['update']> {
    return this.pensionsService.update(id, dto, user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soft delete pension (Owner or Admin)' })
  @ApiParam({ name: 'id', type: String, description: 'Pension ID' })
  @ApiEnvelopeResponse(DeleteResultResponseDto, {
    status: 200,
    description: 'Pension deleted successfully',
  })
  @ApiStandardErrors([401, 403, 404, 500])
  async delete(
    @Param('id') id: string,
    @CurrentUser() user: SanitizedUser,
  ): Promise<{ id: string; deleted: boolean }> {
    return this.pensionsService.delete(id, user);
  }
}
