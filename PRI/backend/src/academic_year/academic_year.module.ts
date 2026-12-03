import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { PromotorRequest } from '../database/promotor-request/promotor-request.entity';
import { AcademicYear } from '../database/academic_year/academic_year.entity';
import { UserDBModule } from '../database/users/users.module';
import { AcademicYearController } from './academic_year.controller';
import { AcademicYearService } from './academic_year.service';

@Module({
  imports: [
    AuthModule,
    UserDBModule,
    TypeOrmModule.forFeature([AcademicYear]),
  ],
  controllers: [AcademicYearController],
  providers: [AcademicYearService],
  exports: [AcademicYearService],
})
export class AcademicYearModule {}
