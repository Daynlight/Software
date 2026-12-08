import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AdminsModule } from '../../admin/admin.module';
import { AdminLocalStrategy } from './local.strategy';
import { AdminJwtStrategy } from './jwt.strategy';

import { AdminAuthController } from './auth.controller';
import { AdminAuthService } from './auth.service';

@Module({
  imports: [
    AdminsModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: cfg.get('JWT_EXPIRES') ?? '1d' },
      }),
    }),
  ],
  controllers: [AdminAuthController],
  providers: [AdminAuthService, AdminLocalStrategy, AdminJwtStrategy],
})
export class AdminAuthModule {}
