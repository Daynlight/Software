import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminJwtAuthGuard } from '../auth/admin/guards';
import { UsersService } from '../database/users/users.service';
import { SearchAdminUsersQueryDto } from './dto/search-users.dto';
import { BulkSetPromotorDto, SetPromotorDto } from './dto/set-promotor.dto';

@UseGuards(AdminJwtAuthGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  search(@Query() query: SearchAdminUsersQueryDto) {
    return this.users.searchForAdmin(query);
  }

  @Patch(':id/promotor')
  setPromotor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetPromotorDto,
  ) {
    return this.users.setPromotor(id, dto.enabled);
  }

  @Post('promotor/bulk')
  async bulkSetPromotor(@Body() dto: BulkSetPromotorDto) {
    const users = await this.users.setPromotorForMany(dto.userIds, dto.enabled);
    return { updated: users.length, users };
  }
}
