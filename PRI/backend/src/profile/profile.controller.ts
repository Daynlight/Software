import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { CurrentUser } from '../auth/usos/current-user.decorator';
import { SessionGuard } from '../auth/usos/session.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileService, ProfileView } from './profile.service';

/** A user can only read and change their own profile. */
@UseGuards(SessionGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  get(@CurrentUser() user: UsosSessionUser): Promise<ProfileView> {
    return this.profile.get(user.id);
  }

  @Patch()
  update(
    @CurrentUser() user: UsosSessionUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ProfileView> {
    return this.profile.update(user.id, dto);
  }
}
