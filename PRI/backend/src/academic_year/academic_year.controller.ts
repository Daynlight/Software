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
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { AcademicYear } from '../database/academic_year/academic_year.entity';
import { AdminJwtAuthGuard } from '../auth/admin/guards';
import { SessionGuard } from '../auth/usos/session.guard';
import {
  AcademicYearService,
  CreateAcademicYearInput,
  UpdateAcademicYearInput,
} from './academic_year.service';

// USOS users: read only
@ApiTags('academic-years')
@ApiCookieAuth('pri_session')
@UseGuards(SessionGuard)
@Controller('academic-years')
export class AcademicYearController {
  constructor(private readonly academicYearService: AcademicYearService) {}

  @Get(':year')
  get(@Param('year') year: string): Promise<AcademicYear> {
    return this.academicYearService.get(decodeURIComponent(year));
  }
}

// Admins: read and edit
@ApiTags('admin/academic-years')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
@Controller('admin/academic-years')
export class AdminAcademicYearController {
  constructor(private readonly academicYearService: AcademicYearService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() body: CreateAcademicYearInput): Promise<AcademicYear> {
    return this.academicYearService.create(body);
  }

  @Get(':year')
  get(@Param('year') year: string): Promise<AcademicYear> {
    return this.academicYearService.get(decodeURIComponent(year));
  }

  @Patch(':year')
  update(
    @Param('year') year: string,
    @Body() body: UpdateAcademicYearInput,
  ): Promise<AcademicYear> {
    return this.academicYearService.update(decodeURIComponent(year), body);
  }
}
