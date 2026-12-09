import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Admin } from '../database/admin/admin.entity';
import { AdminsService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminUsersController } from './admin-users.controller';
import { UserDBModule } from '../database/users/users.module';

@Module({
  imports: [TypeOrmModule.forFeature([Admin]), UserDBModule],
  controllers: [AdminController, AdminUsersController],
  providers: [AdminsService],
  exports: [AdminsService],
})
export class AdminsModule {}
