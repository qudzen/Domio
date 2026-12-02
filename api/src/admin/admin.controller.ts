import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../users/user.entity';
import type { PublicUser } from '../users/user.types';
import { AdminService } from './admin.service';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto';
import { AdminBookingsQueryDto } from './dto/admin-bookings-query.dto';
import { AdminListingsQueryDto } from './dto/admin-listings-query.dto';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';
import { RejectListingDto } from './dto/reject-listing.dto';
import { SetRolesDto } from './dto/set-roles.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Статистика' })
  stats() {
    return this.adminService.getStats();
  }

  @Get('listings')
  @ApiOperation({ summary: 'Объекты на модерации (или по статусу)' })
  listings(@Query() query: AdminListingsQueryDto) {
    return this.adminService.listListings(query);
  }

  @Post('listings/:id/approve')
  @ApiOperation({ summary: 'Опубликовать объект' })
  approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Req() request: Request,
  ) {
    return this.adminService.approve(id, user, request.ip);
  }

  @Post('listings/:id/reject')
  @ApiOperation({ summary: 'Отклонить объект с причиной' })
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectListingDto,
    @CurrentUser() user: PublicUser,
    @Req() request: Request,
  ) {
    return this.adminService.reject(id, dto, user, request.ip);
  }

  @Get('users')
  @ApiOperation({ summary: 'Пользователи' })
  users(@Query() query: AdminUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Post('users/:id/ban')
  @ApiOperation({ summary: 'Забанить пользователя' })
  ban(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Req() request: Request,
  ) {
    return this.adminService.ban(id, user, request.ip);
  }

  @Post('users/:id/unban')
  @ApiOperation({ summary: 'Разбанить пользователя' })
  unban(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Req() request: Request,
  ) {
    return this.adminService.unban(id, user, request.ip);
  }

  @Post('users/:id/roles')
  @ApiOperation({ summary: 'Задать роли пользователя' })
  roles(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetRolesDto,
    @CurrentUser() user: PublicUser,
    @Req() request: Request,
  ) {
    return this.adminService.setRoles(id, dto, user, request.ip);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Все брони' })
  bookings(@Query() query: AdminBookingsQueryDto) {
    return this.adminService.listBookings(query);
  }

  @Post('bookings/:id/cancel')
  @ApiOperation({ summary: 'Принудительно отменить бронь' })
  cancelBooking(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Req() request: Request,
  ) {
    return this.adminService.cancelBooking(id, user, request.ip);
  }

  @Post('reviews/:id/hide')
  @ApiOperation({ summary: 'Скрыть отзыв' })
  hideReview(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Req() request: Request,
  ) {
    return this.adminService.hideReview(id, user, request.ip);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Журнал действий администраторов' })
  auditLogs(@Query() query: AdminAuditQueryDto) {
    return this.adminService.listAuditLogs(query);
  }
}
