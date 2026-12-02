import { IsArray, IsInt } from 'class-validator';

export class ReorderPhotosDto {
  @IsArray()
  @IsInt({ each: true })
  photoIds: number[];
}
