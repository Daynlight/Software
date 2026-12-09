import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

import { UsersService } from '../../database/users/users.service';
import { UserRole } from '../../database/users/users.entity';
import { SessionService } from '../usos/session.service';
import { UsosSessionUser } from '../usos/auth.types';
import { ConfigService } from '@nestjs/config';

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
export class MasterKeyAuthService {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionService,
    private readonly config: ConfigService,
  ) {}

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
    };

    const sessionToken = await this.sessions.issue(sessionUser);

    return { user: sessionUser, sessionToken };
  }
}
