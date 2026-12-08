import {
  Body,
  Controller,
  HttpStatus,
  Logger,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { CookieOptions, Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';

import { SESSION_COOKIE } from '../usos/auth.constants';
import { MasterKeyAuthService } from './auth.service';

interface MasterLoginBody {
  id?: string | number;
  master_key?: string;
  masterKey?: string;
}

@Controller('auth')
export class MasterKeyAuthController {
  private readonly logger = new Logger(MasterKeyAuthController.name);

  constructor(
    private readonly auth: MasterKeyAuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('usos/login_master')
  async loginMaster(
    @Body() body: MasterLoginBody,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const frontendUrl = this.config.get('frontendUrl');
    const submittedKey = body?.master_key ?? body?.masterKey ?? '';

    try {
      const { sessionToken } = await this.auth.loginWithMasterKey(
        body?.id ?? '',
        submittedKey,
      );

      response.cookie(
        SESSION_COOKIE,
        sessionToken,
        this.sessionCookieOptions(),
      );

      if (request.accepts('html')) {
        response.redirect(`${frontendUrl}/dashboard`);
        return;
      }

      response
        .status(HttpStatus.OK)
        .json({ ok: true, redirectTo: `${frontendUrl}/dashboard` });
    } catch (error) {
      this.logger.warn(
        `Logowanie przez Master Key nie powiodło się: ${(error as Error).message}`,
      );

      if (request.accepts('html')) {
        response.redirect(`${frontendUrl}/login?error=master_auth_failed`);
        return;
      }

      response.status(HttpStatus.UNAUTHORIZED).json({
        message: (error as Error).message,
      });
    }
  }

  private sessionCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('cookiesSecure'),
      path: '/',
      maxAge: this.config.get('sessionTtlSeconds') * 1000,
    };
  }
}
