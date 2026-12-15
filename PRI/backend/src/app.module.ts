import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import configuration from './config/configuration';
import { validateEnvironment } from './config/environment';

import { UsosAuthModule } from './auth/usos/auth.module';
import { MasterKeyAuthModule } from './auth/master_key/auth.module';
import { AdminAuthModule } from './auth/admin/auth.module';

import { DatabaseModule } from './database/database.module';
import { GroupsModule } from './groups/groups.module';
import { PromotorsModule } from './promotors/promotors.module';
import { AcademicYearModule } from './academic_year/academic_year.module';
import { ProfileModule } from './profile/profile.module';
import { AdminsModule } from './admin/admin.module';
import { AdminRequestsModule } from './admin_requests/admin_requests.module';
import { UsersModule } from './users/users.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env', '../.env'],
      load: [configuration],
      validate: validateEnvironment,
    }),
    UsosAuthModule,
    MasterKeyAuthModule,
    AdminAuthModule,
    DatabaseModule,
    GroupsModule,
    PromotorsModule,
    AcademicYearModule,
    ProfileModule,
    AdminsModule,
    AdminRequestsModule,
    UsersModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
