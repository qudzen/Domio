import { IsString, Length } from 'class-validator';

export class RejectListingDto {
  @IsString()
  @Length(1, 500, { message: 'Укажите причину отклонения' })
  reason: string;
}
