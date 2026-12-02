import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Length(1, 100, { message: 'Имя должно быть от 1 до 100 символов' })
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30, { message: 'Телефон слишком длинный' })
  phone?: string;
}
