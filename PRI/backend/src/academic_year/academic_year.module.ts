import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AcademicYearEntity } from '../database/tables/academic_year/academic_year.entity';

import { UsosAuthModule } from '../auth/usos/auth.module';
import { UsersModule } from '../users/users.module';
import { AcademicYearController, AdminAcademicYearController } from './academic_year.controller';
import { AcademicYearService } from './academic_year.service';

@Module({
  imports: [
    UsosAuthModule,
    UsersModule,
    TypeOrmModule.forFeature([AcademicYearEntity]),
  ],
  controllers: [AcademicYearController, AdminAcademicYearController],
  providers: [AcademicYearService],
  exports: [AcademicYearService],
})
export class AcademicYearModule {}
