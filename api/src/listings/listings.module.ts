import { BadRequestException, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { randomUUID } from 'crypto';
import { resolve } from 'path';
import { AuditModule } from '../audit/audit.module';
import { Booking } from '../bookings/booking.entity';
import { BlockedDate } from '../bookings/blocked-date.entity';
import { Amenity } from './amenity.entity';
import { AmenitiesController } from './amenities.controller';
import { ListingPhoto } from './listing-photo.entity';
import { Listing } from './listing.entity';
import { ListingsController } from './listings.controller';
import { ListingsService } from './listings.service';

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

@Module({
  imports: [
    AuditModule,
    TypeOrmModule.forFeature([
      Listing,
      ListingPhoto,
      Amenity,
      Booking,
      BlockedDate,
    ]),
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const uploadsDir = resolve(
          configService.get<string>('UPLOADS_DIR') ?? './uploads',
        );
        mkdirSync(uploadsDir, { recursive: true });

        return {
          storage: diskStorage({
            destination: uploadsDir,
            filename: (_request, file, callback) => {
              const extension = MIME_EXTENSIONS[file.mimetype] ?? '.bin';
              callback(null, `${randomUUID()}${extension}`);
            },
          }),
          limits: { fileSize: 5 * 1024 * 1024, files: 10 },
          fileFilter: (_request, file, callback) => {
            if (MIME_EXTENSIONS[file.mimetype]) {
              callback(null, true);
            } else {
              callback(
                new BadRequestException('Допустимы только JPEG, PNG и WebP'),
                false,
              );
            }
          },
        };
      },
    }),
  ],
  controllers: [ListingsController, AmenitiesController],
  providers: [ListingsService],
  exports: [ListingsService],
})
export class ListingsModule {}
