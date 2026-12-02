import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const LISTING_TYPES = ['apartment', 'house', 'room'] as const;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateListingDto {
  @IsString()
  @Length(5, 120, { message: 'Заголовок должен быть от 5 до 120 символов' })
  title: string;

  @IsString()
  @Length(20, 5000, { message: 'Описание должно быть от 20 до 5000 символов' })
  description: string;

  @IsIn(LISTING_TYPES, { message: 'Недопустимый тип объекта' })
  type: string;

  @IsString()
  @IsNotEmpty({ message: 'Укажите город' })
  @MaxLength(120)
  city: string;

  @IsString()
  @IsNotEmpty({ message: 'Укажите адрес' })
  @MaxLength(255)
  address: string;

  @IsInt()
  @Min(1, { message: 'Цена должна быть больше 0' })
  pricePerNight: number;

  @IsInt()
  @Min(1)
  @Max(30)
  maxGuests: number;

  @IsInt()
  @Min(1)
  @Max(20)
  rooms: number;

  @IsString()
  @Matches(TIME_PATTERN, { message: 'Время заезда в формате HH:MM' })
  checkInTime: string;

  @IsString()
  @Matches(TIME_PATTERN, { message: 'Время выезда в формате HH:MM' })
  checkOutTime: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rules?: string;
}
