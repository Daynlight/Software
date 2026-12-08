import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsosAuthModule } from '../auth/usos/auth.module';
import { PromotorRequest } from '../database/promotor-request/promotor-request.entity';
import { AcademicYear } from '../database/academic_year/academic_year.entity';
import { UserDBModule } from '../database/users/users.module';
import { AcademicYearController } from './academic_year.controller';
import { AcademicYearService } from './academic_year.service';

@Module({
  imports: [
    UsosAuthModule,
    UserDBModule,
    TypeOrmModule.forFeature([AcademicYear]),
  ],
  controllers: [AcademicYearController],
  providers: [AcademicYearService],
  exports: [AcademicYearService],
})
export class AcademicYearModule {}
