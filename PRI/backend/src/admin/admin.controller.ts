import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AdminsService } from './admin.service';
import { AdminJwtAuthGuard } from '../auth/admin/guards';
import { CreateAdminDto } from './dto/create-admin.dto';
import { ChangePasswordDto } from './dto/change_password.dto';

@UseGuards(AdminJwtAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private admins: AdminsService) {}

  @Get('me')
  me(@Request() req) {
    const { id, email, name } = req.user;
    return { id, email, name };
  }

  @Get()
  list() {
    return this.admins.findAll();
  }

  @Post()
  create(@Body() dto: CreateAdminDto) {
    return this.admins.create(dto.email, dto.password, dto.name);
  }

  @Delete(':id')
  async remove(@Request() req, @Param('id', ParseUUIDPipe) id: string) {
    if (id === req.user.id)
      throw new BadRequestException('You cannot delete yourself');
    await this.admins.remove(id);
    return { success: true };
  }

  @Patch('me/password')
  async changePassword(@Request() req, @Body() dto: ChangePasswordDto) {
    await this.admins.changePassword(
      req.user.id,
      dto.currentPassword,
      dto.newPassword,
    );
    return { success: true };
  }

  @Patch(':id/active')
  async setActive(
    @Request() req,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('isActive') isActive: boolean,
  ) {
    if (id === req.user.id)
      throw new BadRequestException('You cannot deactivate yourself');
    await this.admins.setActive(id, !!isActive);
    return { success: true };
  }
}
