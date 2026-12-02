import { IsArray, IsInt } from 'class-validator';

export class SetAmenitiesDto {
  @IsArray()
  @IsInt({ each: true })
  amenityIds: number[];
}
