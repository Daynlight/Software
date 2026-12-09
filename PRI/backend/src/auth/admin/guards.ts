import { AuthGuard } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';

@Injectable()
export class AdminLocalAuthGuard extends AuthGuard('local') {}

@Injectable()
export class AdminJwtAuthGuard extends AuthGuard('jwt') {}
