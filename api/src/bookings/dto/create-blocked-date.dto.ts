import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreateBlockedDateDto {
  @Matches(DATE_PATTERN, { message: 'from в формате YYYY-MM-DD' })
  from: string;

  @Matches(DATE_PATTERN, { message: 'to в формате YYYY-MM-DD' })
  to: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
