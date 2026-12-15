import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { AdminsService } from '../../admin/admin.service';
import { AdminEntity } from '../../database/tables/admin/admin.entity';

@Injectable()
export class AdminAuthService {
  constructor(
    private admins: AdminsService,
    private jwt: JwtService,
  ) {}

  async validateAdmin(email: string, password: string) {
    const admin = await this.admins.findByEmailWithPassword(email);
    if (!admin || !admin.isActive) return null;
    const ok = await bcrypt.compare(password, admin.password);
    if (!ok) return null;
    const { password: storedPassword, ...safe } = admin;
    void storedPassword;
    return safe as AdminEntity;
  }

  login(admin: AdminEntity) {
    const payload = { sub: admin.id, email: admin.email };
    return {
      access_token: this.jwt.sign(payload),
      admin: { id: admin.id, email: admin.email, name: admin.name },
    };
  }
}
