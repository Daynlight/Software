import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfiguration } from '../config/configuration';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseEntities } from './data-source';
import { InitialSchema1732400000000 } from './migrations/1732400000000-InitialSchema';
import { AddPromotorToUsersRoleEnum1733100000000 } from './migrations/1733100000000-AddPromotorToUsersRoleEnum';
import { Refactor1733268600000 } from './migrations/1733268600000-Refactor';
import { AddUserProfile1733500000000 } from './migrations/1733500000000-AddUserProfile';
import { CreateAdmins1796603400000 } from './migrations/1796603400000-CreateAdmins';
import { CreateAdminRequests1796603400001 } from './migrations/1796603400001-CreateAdminRequests';
import { UpdateGroupsMemberCountCheckConstraint1765209600000 } from './migrations/1765209600000-UpdateGroupsMemberCountCheckConstraint';
import { UpdateGroupConstraints1765220600000 } from './migrations/1765220600000-UpdateGroupConstraints';
import { AddPreviousRoleToUsers1796603400002 } from './migrations/1796603400002-AddPreviousRoleToUsers';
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
            Refactor1733268600000,
            AddUserProfile1733500000000,
            CreateAdmins1796603400000,
            CreateAdminRequests1796603400001,
            UpdateGroupsMemberCountCheckConstraint1765209600000,
            UpdateGroupConstraints1765220600000,
            AddPreviousRoleToUsers1796603400002,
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
