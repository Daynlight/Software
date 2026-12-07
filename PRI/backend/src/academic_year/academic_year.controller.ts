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
import {
  AcademicYearService,
  CreateAcademicYearInput,
  UpdateAcademicYearInput,
} from './academic_year.service';
import { LocalAuthGuard } from '../admin/auth/guards'; 

@Controller('academic-years')
export class AcademicYearController {
  constructor(private readonly academicYearService: AcademicYearService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(LocalAuthGuard)
  create(@Body() body: CreateAcademicYearInput): Promise<AcademicYear> {
    return this.academicYearService.create(body);
  }

  @Get(':year')
  get(@Param('year') year: string): Promise<AcademicYear> {
    return this.academicYearService.get(decodeURIComponent(year));
  }

  @Patch(':year')
  @UseGuards(LocalAuthGuard)
  update(
    @Param('year') year: string,
    @Body() body: UpdateAcademicYearInput,
  ): Promise<AcademicYear> {
    return this.academicYearService.update(decodeURIComponent(year), body);
  }
}
