import { Controller, Post, Request, UseGuards } from '@nestjs/common';

import { AdminAuthService } from './auth.service';
import { AdminLocalAuthGuard } from './guards';

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private auth: AdminAuthService) {}

  @UseGuards(AdminLocalAuthGuard)
  @Post('login')
  login(@Request() req) {
    return this.auth.login(req.user);
  }
}
