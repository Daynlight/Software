import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfiguration } from '../config/configuration';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseEntities } from './data-source';
import { InitialSchema1732400000000 } from './migrations/1732400000000-InitialSchema';
import { AddPromotorToUsersRoleEnum1733100000000 } from './migrations/1733100000000-AddPromotorToUsersRoleEnum';
import { Refactor1733268600000 } from './migrations/1733268600000-Refactor';
import { AddGroupListing1733200000000 } from './migrations/1733200000000-AddGroupListing';
import { LockGroupsOnPromotorAcceptance1733300000000 } from './migrations/1733300000000-LockGroupsOnPromotorAcceptance';
import { AddPromotorProjectLimit1733400000000 } from './migrations/1733400000000-AddPromotorProjectLimit';
import { AddUserProfile1733500000000 } from './migrations/1733500000000-AddUserProfile';
import { AddStudentType1733500000000 } from './migrations/1733500000000-AddStudentType';
import { UpdateGroupsMemberCountCheckConstraint1765209600000 } from './migrations/1765209600000-UpdateGroupsMemberCountCheckConstraint';
import { UpdateGroupConstraints1765220600000 } from './migrations/1765220600000-UpdateGroupConstraints';
import { CreateAdmins1796603400000 } from './migrations/1796603400000-CreateAdmins';
import { CreateAdminRequests1796603400001 } from './migrations/1796603400001-CreateAdminRequests';
import { AddPreviousRoleToUsers1796603400002 } from './migrations/1796603400002-AddPreviousRoleToUsers';
import { StudentAds1796603400003 } from './migrations/1796603400003-StudentAds';
import { AddUserMaxProjectsAndFields1733707626000 } from './migrations/1733707626000-AddUserMaxProjectsAndFields';
import { UserDBModule } from './users/users.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const database = config.get<AppConfiguration['database']>('database');

        return {
          type: 'postgres' as const,
          host: database.host,
          port: database.port,
          username: database.username,
          password: database.password,
          database: database.database,
          entities: databaseEntities,
          migrations: [
            InitialSchema1732400000000,
            AddPromotorToUsersRoleEnum1733100000000,
            AddGroupListing1733200000000,
            LockGroupsOnPromotorAcceptance1733300000000,
            AddPromotorProjectLimit1733400000000,
            Refactor1733268600000,
            AddUserProfile1733500000000,
            CreateAdmins1796603400000,
            CreateAdminRequests1796603400001,
            UpdateGroupsMemberCountCheckConstraint1765209600000,
            UpdateGroupConstraints1765220600000,
            AddPreviousRoleToUsers1796603400002,
            StudentAds1796603400003,
            AddStudentType1733500000000,
            AddUserMaxProjectsAndFields1733707626000,
          ],
          migrationsRun: true,
          migrationsTransactionMode: 'each',
          synchronize: false,
        };
      },
    }),
    UserDBModule,
  ],
})
export class DatabaseModule {}
