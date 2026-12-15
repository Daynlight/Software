import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger';

import { AcademicYearEntity } from '../database/tables/academic_year/academic_year.entity';

import { AdminJwtAuthGuard } from '../auth/admin/guards';
import { SessionGuard } from '../auth/usos/session.guard';
import { AcademicYearService, CreateAcademicYearInput, UpdateAcademicYearInput } from './academic_year.service';

@ApiTags('academic-years')
@ApiCookieAuth('pri_session')
@UseGuards(SessionGuard)
@Controller('academic-years')
export class AcademicYearController {
  constructor(private readonly academicYearService: AcademicYearService) {}

  @Get(':year')
  get(@Param('year') year: string): Promise<AcademicYearEntity> {
    return this.academicYearService.get(decodeURIComponent(year));
  }
}

@ApiTags('admin/academic-years')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
@Controller('admin/academic-years')
export class AdminAcademicYearController {
  constructor(private readonly academicYearService: AcademicYearService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() body: CreateAcademicYearInput): Promise<AcademicYearEntity> {
    return this.academicYearService.create(body);
  }

  @Get(':year')
  get(@Param('year') year: string): Promise<AcademicYearEntity> {
    return this.academicYearService.get(decodeURIComponent(year));
  }

  @Patch(':year')
  update(
    @Param('year') year: string,
    @Body() body: UpdateAcademicYearInput,
  ): Promise<AcademicYearEntity> {
    return this.academicYearService.update(decodeURIComponent(year), body);
  }
}
