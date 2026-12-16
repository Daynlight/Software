import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/usos/current-user.decorator';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { SessionGuard } from '../auth/usos/session.guard';
import { AdFilters, StudentAdDto } from './student-ads.dto';
import { StudentAdsService } from './student-ads.service';

@ApiTags('student-ads')
@ApiCookieAuth('pri_session')
@UseGuards(SessionGuard)
@Controller('student-ads')
export class StudentAdsController {
  constructor(private readonly ads: StudentAdsService) {}

  @Get()
  list(@CurrentUser() user: UsosSessionUser, @Query() filters: AdFilters) {
    return this.ads.list(user.id, filters);
  }

  @Put('me')
  publish(@CurrentUser() user: UsosSessionUser, @Body() dto: StudentAdDto) {
    return this.ads.publish(user.id, dto);
  }

  @Delete('me')
  @HttpCode(204)
  withdraw(@CurrentUser() user: UsosSessionUser) {
    return this.ads.withdraw(user.id);
  }

  @Post(':adId/invitations/:groupId/accept')
  @HttpCode(204)
  accept(
    @CurrentUser() user: UsosSessionUser,
    @Param('adId', ParseUUIDPipe) adId: string,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ) {
    return this.ads.accept(user, adId, groupId);
  }

  @Delete(':adId/invitations/:groupId')
  @HttpCode(204)
  reject(
    @CurrentUser() user: UsosSessionUser,
    @Param('adId', ParseUUIDPipe) adId: string,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ) {
    return this.ads.reject(user.id, adId, groupId);
  }

  @Put(':adId/invitations/:groupId')
  @HttpCode(204)
  invite(
    @CurrentUser() user: UsosSessionUser,
    @Param('adId', ParseUUIDPipe) adId: string,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ) {
    return this.ads.invite(user, adId, groupId);
  }
}
