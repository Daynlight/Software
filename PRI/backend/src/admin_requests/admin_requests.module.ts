import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsosAuthModule } from '../auth/usos/auth.module';
import { SessionGuard } from '../auth/usos/session.guard';
import { AdminRequest } from '../database/admin/requests.entity';
import { UserDBModule } from '../database/users/users.module';
import { AdminRequestsController } from './admin_requests.controller';
import { AdminRequestsService } from './admin_requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AdminRequest]),
    UsosAuthModule,
    UserDBModule,
  ],
  controllers: [AdminRequestsController],
  providers: [AdminRequestsService, SessionGuard],
  exports: [AdminRequestsService],
})
export class AdminRequestsModule {}
