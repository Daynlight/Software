import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsosAuthModule } from '../auth/usos/auth.module';
import { Group } from '../database/groups/groups.entity';
import { PromotorRequest } from '../database/promotor-request/promotor-request.entity';
import { UserDBModule } from '../database/users/users.module';
import { PromotorsController } from './promotors.controller';
import { PromotorsService } from './promotors.service';

@Module({
  imports: [
    UsosAuthModule,
    UserDBModule,
    TypeOrmModule.forFeature([PromotorRequest, Group]),
  ],
  controllers: [PromotorsController],
  providers: [PromotorsService],
  exports: [PromotorsService],
})
export class PromotorsModule {}
