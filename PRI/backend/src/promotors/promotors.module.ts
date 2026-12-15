import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { GroupEntity } from '../database/tables/groups/groups.entity';
import { PromotorRequestEntity } from '../database/tables/promotor_request/promotor_request.entity';

import { UsosAuthModule } from '../auth/usos/auth.module';
import { UsersModule } from '../users/users.module';

import { PromotorsController } from './promotors.controller';
import { PromotorsService } from './promotors.service';

@Module({
  imports: [
    UsosAuthModule,
    UsersModule,
    TypeOrmModule.forFeature([PromotorRequestEntity, GroupEntity]),
  ],
  controllers: [PromotorsController],
  providers: [PromotorsService],
  exports: [PromotorsService],
})
export class PromotorsModule {}
