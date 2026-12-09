import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';

import { AdminAuthService } from './auth.service';

@Injectable()
export class AdminLocalStrategy extends PassportStrategy(Strategy) {
  constructor(private auth: AdminAuthService) {
    super({ usernameField: 'email' });
  }

  async validate(email: string, password: string) {
    const admin = await this.auth.validateAdmin(email, password);
    if (!admin) throw new UnauthorizedException('Invalid email or password');
    return admin;
  }
}
