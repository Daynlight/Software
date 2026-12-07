import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { SessionGuard } from '../auth/session.guard';
import { AdminRequest } from '../database/admin/requests.entity';
import { UserDBModule } from '../database/users/users.module';
import { AdminRequestsController } from './admin_requests.controller';
import { AdminRequestsService } from './admin_requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AdminRequest]),
    AuthModule,
    UserDBModule,
  ],
  controllers: [AdminRequestsController],
  providers: [AdminRequestsService, SessionGuard],
  exports: [AdminRequestsService],
})
export class AdminRequestsModule {}
