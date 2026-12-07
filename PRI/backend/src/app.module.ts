import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import configuration from './config/configuration';
import { validateEnvironment } from './config/environment';
import { DatabaseModule } from './database/database.module';
import { GroupsModule } from './groups/groups.module';
import { PromotorsModule } from './promotors/promotors.module';
import { AcademicYearModule } from './academic_year/academic_year.module';
import { ProfileModule } from './profile/profile.module';
import { AdminsModule } from './admin/admin.module';
import { AdminAuthModule } from './admin/auth/auth.module';
import { AdminRequestsModule } from './admin_requests/admin_requests.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env', '../.env'],
      load: [configuration],
      validate: validateEnvironment,
    }),
    AuthModule,
    DatabaseModule,
    GroupsModule,
    PromotorsModule,
    AcademicYearModule,
    ProfileModule,
    AdminsModule,
    AdminAuthModule,
    AdminRequestsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
