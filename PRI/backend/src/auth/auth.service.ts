import { timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HandshakeCookieService } from './handshake-cookie.service';
import { SessionService } from './session.service';
import { UsosOAuthClient } from './usos-oauth.client';
import { UsosSessionUser } from './auth.types';
import { UsersService } from '../database/users/users.service';
import { StudentType, UserRole } from '../database/users/users.entity';

export interface LoginStart {
  authorizationUrl: string;
  handshake: string;
}

export interface LoginResult {
  user: UsosSessionUser;
  sessionToken: string;
}

function safeEquals(left: string, right: string): boolean {
  const leftBuf = Buffer.from(left, 'utf8');
  const rightBuf = Buffer.from(right, 'utf8');
  if (leftBuf.length === 0 || leftBuf.length !== rightBuf.length) {
    return false;
  }
  return timingSafeEqual(leftBuf, rightBuf);
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usos: UsosOAuthClient,
    private readonly handshakeCookies: HandshakeCookieService,
    private readonly sessions: SessionService,
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  async begin(): Promise<LoginStart> {
    const requestToken = await this.usos.requestToken();
    const baseUrl = this.config.get('usos.baseUrl');

    return {
      authorizationUrl: `${baseUrl}/services/oauth/authorize?oauth_token=${encodeURIComponent(requestToken.token)}`,
      handshake: this.handshakeCookies.seal(requestToken),
    };
  }

  async complete(
    handshake: string | undefined,
    verifier: string | undefined,
  ): Promise<LoginResult> {
    if (!verifier) {
      throw new UnauthorizedException('Brak kodu autoryzacji USOS');
    }

    const tokens = this.handshakeCookies.open(handshake);

    if (!tokens) {
      throw new UnauthorizedException('Sesja logowania przez USOS wygasła');
    }

    const accessToken = await this.usos.exchangeToken(tokens, verifier);
    const usosProfile = await this.usos.fetchUser(accessToken);

    const usosId = Number(usosProfile.id);
    if (!Number.isInteger(usosId) || usosId <= 0) {
      throw new UnauthorizedException(
        'Niepoprawny identyfikator użytkownika USOS',
      );
    }

    const dbUser = await this.users.upsertFromUsos({
      usosId,
      firstName: usosProfile.firstName,
      lastName: usosProfile.lastName,
      studentNumber: usosProfile.studentNumber,
      email: usosProfile.email,
      role: usosProfile.role,
    });

    const sessionUser: UsosSessionUser = {
      id: dbUser.id,
      usos_id: dbUser.usos_id,
      firstName: dbUser.first_name,
      lastName: dbUser.last_name,
      studentNumber: dbUser.student_number,
      email: dbUser.email,
      photoUrl: usosProfile.photoUrl,
      role: dbUser.role,
      studentType: dbUser.student_type ?? null,
    };

    const sessionToken = await this.sessions.issue(sessionUser);

    return { user: sessionUser, sessionToken };
  }

  async loginWithMasterKey(
    usosIdInput: string | number,
    masterKey: string,
  ): Promise<LoginResult> {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException(
        'Logowanie przez Master Key jest dostępne tylko w środowisku deweloperskim',
      );
    }

    const configuredKey = (
      this.config.get<string>('masterKey') ??
      process.env.MASTER_KEY ??
      ''
    ).trim();
    const providedKey = (masterKey ?? '').trim();

    if (
      !configuredKey ||
      !providedKey ||
      !safeEquals(providedKey, configuredKey)
    ) {
      throw new UnauthorizedException('Nieprawidłowy Master Key');
    }

    const usosId = Number(usosIdInput);
    if (!Number.isInteger(usosId) || usosId <= 0) {
      throw new BadRequestException('Nieprawidłowe USOS ID');
    }

    const existingUser = await this.users.findByUsosId(usosId);

    const dbUser =
      existingUser ??
      (await this.users.upsertFromUsos({
        usosId,
        firstName: 'Dev',
        lastName: `User ${usosId}`,
        studentNumber: null,
        email: null,
        role: UserRole.STUDENT,
      }));

    const sessionUser: UsosSessionUser = {
      id: dbUser.id,
      usos_id: dbUser.usos_id,
      firstName: dbUser.first_name,
      lastName: dbUser.last_name,
      studentNumber: dbUser.student_number,
      email: dbUser.email,
      photoUrl: null,
      role: dbUser.role,
      studentType: dbUser.student_type ?? null,
    };

    const sessionToken = await this.sessions.issue(sessionUser);

    return { user: sessionUser, sessionToken };
  }

  async getCurrentUser(sessionUser: UsosSessionUser): Promise<UsosSessionUser> {
    const user = await this.users.findById(sessionUser.id);
    if (!user) {
      throw new UnauthorizedException('Brak aktywnej sesji');
    }

    return {
      ...sessionUser,
      firstName: user.first_name,
      lastName: user.last_name,
      studentNumber: user.student_number,
      email: user.email,
      role: user.role,
      studentType: user.student_type ?? null,
    };
  }

  async selectStudentType(
    userId: string,
    studentType: StudentType,
  ): Promise<StudentType> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Brak aktywnej sesji');
    }
    if (user.role !== UserRole.STUDENT) {
      throw new ForbiddenException('Tylko studenci mogą ustawić tryb studiów.');
    }
    if (user.student_type != null) {
      throw new ConflictException('Tryb studiów został już wybrany.');
    }

    const updated = await this.users.setStudentTypeIfUnset(userId, studentType);
    if (!updated) {
      throw new ConflictException('Tryb studiów został już wybrany.');
    }

    return studentType;
  }
}
