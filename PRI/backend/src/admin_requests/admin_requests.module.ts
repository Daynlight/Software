import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsosAuthModule } from '../auth/usos/auth.module';
import { SessionGuard } from '../auth/usos/session.guard';
import { AdminRequestEntity } from '../database/tables/admin_requests/admin_requests.entity';
import { UsersModule } from '../users/users.module';

import { AdminRequestsController } from './admin_requests.controller';
import { AdminRequestsService } from './admin_requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AdminRequestEntity]),
    UsosAuthModule,
    UsersModule,
  ],
  controllers: [AdminRequestsController],
  providers: [AdminRequestsService, SessionGuard],
  exports: [AdminRequestsService],
})
export class AdminRequestsModule {}
