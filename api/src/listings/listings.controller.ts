import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../users/user.entity';
import type { PublicUser } from '../users/user.types';
import { CreateListingDto } from './dto/create-listing.dto';
import { ListingQueryDto } from './dto/listing-query.dto';
import { ReorderPhotosDto } from './dto/reorder-photos.dto';
import { SetAmenitiesDto } from './dto/set-amenities.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { ListingsService } from './listings.service';

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Поиск опубликованных объектов' })
  search(@Query() query: ListingQueryDto) {
    return this.listingsService.search(query);
  }

  @Roles(Role.HOST)
  @Get('my')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Мои объекты' })
  findMy(@CurrentUser() user: PublicUser) {
    return this.listingsService.findMy(user.id);
  }

  @OptionalAuth()
  @Get(':id/availability')
  @ApiOperation({ summary: 'Занятые даты объекта' })
  availability(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser | undefined,
  ) {
    return this.listingsService.availability(id, user);
  }

  @OptionalAuth()
  @Get(':id')
  @ApiOperation({ summary: 'Объект по id' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser | undefined,
  ) {
    return this.listingsService.findOne(id, user);
  }

  @Roles(Role.HOST)
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Создать объект (DRAFT)' })
  create(@CurrentUser() user: PublicUser, @Body() dto: CreateListingDto) {
    return this.listingsService.create(user.id, dto);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Редактировать объект' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Body() dto: UpdateListingDto,
  ) {
    return this.listingsService.update(id, user, dto);
  }

  @Post(':id/submit')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Отправить на модерацию' })
  submit(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.listingsService.submit(id, user);
  }

  @Post(':id/archive')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Архивировать объект' })
  archive(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.listingsService.archive(id, user);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Удалить объект (мягко)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.listingsService.remove(id, user);
  }

  @Put(':id/amenities')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Задать удобства объекта' })
  setAmenities(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Body() dto: SetAmenitiesDto,
  ) {
    return this.listingsService.setAmenities(id, user, dto);
  }

  @Post(':id/photos')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Загрузить фото (до 10)' })
  @UseInterceptors(FilesInterceptor('files', 10))
  addPhotos(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.listingsService.addPhotos(id, user, files);
  }

  @Delete(':id/photos/:photoId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Удалить фото' })
  deletePhoto(
    @Param('id', ParseIntPipe) id: number,
    @Param('photoId', ParseIntPipe) photoId: number,
    @CurrentUser() user: PublicUser,
  ) {
    return this.listingsService.deletePhoto(id, user, photoId);
  }

  @Patch(':id/photos/order')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Задать порядок фото' })
  reorderPhotos(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: PublicUser,
    @Body() dto: ReorderPhotosDto,
  ) {
    return this.listingsService.reorderPhotos(id, user, dto);
  }
}
