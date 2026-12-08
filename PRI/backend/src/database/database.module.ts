import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfiguration } from '../config/configuration';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseEntities } from './data-source';
import { InitialSchema1732400000000 } from './migrations/1732400000000-InitialSchema';
import { AddPromotorToUsersRoleEnum1733100000000 } from './migrations/1733100000000-AddPromotorToUsersRoleEnum';
import { AddGroupListing1733200000000 } from './migrations/1733200000000-AddGroupListing';
import { LockGroupsOnPromotorAcceptance1733300000000 } from './migrations/1733300000000-LockGroupsOnPromotorAcceptance';
import { AddPromotorProjectLimit1733400000000 } from './migrations/1733400000000-AddPromotorProjectLimit';
import { AddStudentType1733500000000 } from './migrations/1733500000000-AddStudentType';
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
            AddStudentType1733500000000,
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
