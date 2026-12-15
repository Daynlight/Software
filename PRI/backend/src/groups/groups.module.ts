import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';
import { UsosAuthModule } from '../auth/usos/auth.module';
import { SessionGuard } from '../auth/usos/session.guard';

import { GroupEntity } from '../database/tables/groups/groups.entity';
import { GroupMemberEntity } from '../database/tables/groups_members/groups_members.entity';
import { JoinRequestEntity } from '../database/tables/join_requests/join_requests.entity';
import { AcademicYearEntity } from '../database/tables/academic_year/academic_year.entity';

import { UsersModule } from '../users/users.module';
import { GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([GroupEntity, GroupMemberEntity, JoinRequestEntity, AcademicYearEntity]),
    UsosAuthModule,
    UsersModule,
  ],
  controllers: [GroupsController],
  providers: [GroupsService, SessionGuard],
})
export class GroupsModule {}
