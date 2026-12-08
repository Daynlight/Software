import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CookieOptions, Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  HANDSHAKE_COOKIE,
  HANDSHAKE_TTL_SECONDS,
  SESSION_COOKIE,
} from './auth.constants';
import { AuthenticatedRequest, SessionGuard } from './session.guard';
import { UsosSessionUser } from './auth.types';
import { SetStudentTypeDto } from './dto/set-student-type.dto';
import { StudentType } from '../database/users/users.entity';

interface MasterLoginBody {
  id?: string | number;
  master_key?: string;
  masterKey?: string;
}

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Get('usos/login')
  async login(@Res() response: Response): Promise<void> {
    try {
      const { authorizationUrl, handshake } = await this.auth.begin();

      response.cookie(
        HANDSHAKE_COOKIE,
        handshake,
        this.handshakeCookieOptions(),
      );
      response.redirect(authorizationUrl);
    } catch (error) {
      this.logger.warn(
        `Nie udało się rozpocząć logowania przez USOS: ${(error as Error).message}`,
      );
      response.redirect(
        `${this.config.get('frontendUrl')}/login?error=usos_unavailable`,
      );
    }
  }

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

  @Get('usos/callback')
  async callback(
    @Query('oauth_verifier') verifier: string | undefined,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const { sessionToken } = await this.auth.complete(
        request.cookies?.[HANDSHAKE_COOKIE],
        verifier,
      );

      response.cookie(
        SESSION_COOKIE,
        sessionToken,
        this.sessionCookieOptions(),
      );
      response.clearCookie(HANDSHAKE_COOKIE, { path: '/' });
      response.redirect(`${this.config.get('frontendUrl')}/dashboard`);
    } catch (error) {
      this.logger.warn(
        `Logowanie przez USOS nie powiodło się: ${(error as Error).message}`,
      );
      response.clearCookie(HANDSHAKE_COOKIE, { path: '/' });
      response.redirect(
        `${this.config.get('frontendUrl')}/login?error=usos_auth_failed`,
      );
    }
  }

  @UseGuards(SessionGuard)
  @Get('me')
  me(@Req() request: AuthenticatedRequest): Promise<UsosSessionUser> {
    return this.auth.getCurrentUser(request.user!);
  }

  @UseGuards(SessionGuard)
  @Patch('me/student-type')
  async selectStudentType(
    @Body() body: SetStudentTypeDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<{ studentType: StudentType }> {
    const studentType = await this.auth.selectStudentType(
      request.user!.id,
      body.studentType,
    );
    return { studentType };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  private handshakeCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('cookiesSecure'),
      path: '/',
      maxAge: HANDSHAKE_TTL_SECONDS * 1000,
    };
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
