import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { PublicUser } from '../users/user.types';
import { FavoritesService } from './favorites.service';

@ApiTags('favorites')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  @ApiOperation({ summary: 'Избранные объекты' })
  list(@CurrentUser() user: PublicUser) {
    return this.favoritesService.list(user.id);
  }

  @Put(':listingId')
  @ApiOperation({ summary: 'Добавить в избранное (идемпотентно)' })
  add(
    @CurrentUser() user: PublicUser,
    @Param('listingId', ParseIntPipe) listingId: number,
  ) {
    return this.favoritesService.add(user.id, listingId);
  }

  @Delete(':listingId')
  @ApiOperation({ summary: 'Убрать из избранного' })
  remove(
    @CurrentUser() user: PublicUser,
    @Param('listingId', ParseIntPipe) listingId: number,
  ) {
    return this.favoritesService.remove(user.id, listingId);
  }
}
