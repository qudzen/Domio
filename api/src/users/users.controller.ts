import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { PublicUser } from './user.types';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Текущий пользователь' })
  async getMe(@CurrentUser() user: PublicUser): Promise<PublicUser> {
    return (await this.usersService.findAuthUser(user.id)) ?? user;
  }

  @Patch('me')
  @ApiOperation({ summary: 'Обновить имя и телефон' })
  updateMe(
    @CurrentUser() user: PublicUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<PublicUser> {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Post('me/password')
  @ApiOperation({ summary: 'Сменить пароль' })
  async changePassword(
    @CurrentUser() user: PublicUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<{ success: true }> {
    await this.usersService.changePassword(user.id, dto);
    return { success: true };
  }

  @Post('me/become-host')
  @ApiOperation({ summary: 'Получить роль HOST' })
  becomeHost(@CurrentUser() user: PublicUser): Promise<PublicUser> {
    return this.usersService.becomeHost(user.id);
  }
}
