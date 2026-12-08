import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AcademicYear } from '../database/academic_year/academic_year.entity';
import { AdminLocalAuthGuard } from '../auth/admin/guards';

import {
  AcademicYearService,
  CreateAcademicYearInput,
  UpdateAcademicYearInput,
} from './academic_year.service';

@Controller('academic-years')
export class AcademicYearController {
  constructor(private readonly academicYearService: AcademicYearService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AdminLocalAuthGuard)
  create(@Body() body: CreateAcademicYearInput): Promise<AcademicYear> {
    return this.academicYearService.create(body);
  }

  @Get(':year')
  get(@Param('year') year: string): Promise<AcademicYear> {
    return this.academicYearService.get(decodeURIComponent(year));
  }

  @Patch(':year')
  @UseGuards(AdminLocalAuthGuard)
  update(
    @Param('year') year: string,
    @Body() body: UpdateAcademicYearInput,
  ): Promise<AcademicYear> {
    return this.academicYearService.update(decodeURIComponent(year), body);
  }
}
