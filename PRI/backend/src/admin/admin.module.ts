import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AdminEntity } from '../database/tables/admin/admin.entity';

import { AdminsService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminUsersController } from './admin-users.controller';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [TypeOrmModule.forFeature([AdminEntity]), UsersModule],
  controllers: [AdminController, AdminUsersController],
  providers: [AdminsService],
  exports: [AdminsService],
})
export class AdminsModule {}
