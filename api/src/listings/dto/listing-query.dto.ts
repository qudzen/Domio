import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ListingSort = 'price_asc' | 'price_desc' | 'rating' | 'newest';

export class ListingQueryDto {
  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'checkIn в формате YYYY-MM-DD' })
  checkIn?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'checkOut в формате YYYY-MM-DD' })
  checkOut?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  guests?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceMax?: number;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @Transform(({ value }): unknown =>
    typeof value === 'string'
      ? value
          .split(',')
          .filter((item) => item.trim() !== '')
          .map((item) => Number(item))
      : value,
  )
  @IsArray()
  @IsInt({ each: true })
  amenities?: number[];

  @IsOptional()
  @IsIn(['price_asc', 'price_desc', 'rating', 'newest'])
  sort?: ListingSort;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 12;
}
