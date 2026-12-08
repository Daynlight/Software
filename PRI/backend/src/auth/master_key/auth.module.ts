import { ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { HandshakeCookieService } from '../usos/handshake-cookie.service';
import { UsosOAuthClient } from '../usos/usos-oauth.client';
import { SessionService } from '../usos/session.service';
import { SessionGuard } from '../usos/session.guard';

import { UsersService } from '../../database/users/users.service';
import { UserDBModule } from '../../database/users/users.module';

import { MasterKeyAuthController } from './auth.controller';
import { MasterKeyAuthService } from './auth.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get('sessionSecret'),
      }),
    }),
    UserDBModule,
  ],
  controllers: [MasterKeyAuthController],
  exports: [JwtModule],
  providers: [
    MasterKeyAuthService,
    HandshakeCookieService,
    SessionGuard,
    SessionService,
    UsosOAuthClient,
  ],
})
export class MasterKeyAuthModule {}
