import { IsInt, IsString, Length, Max, Min } from 'class-validator';

export class CreateReviewDto {
  @IsInt()
  @Min(1, { message: 'Рейтинг от 1 до 5' })
  @Max(5, { message: 'Рейтинг от 1 до 5' })
  rating: number;

  @IsString()
  @Length(3, 2000, { message: 'Текст отзыва от 3 до 2000 символов' })
  text: string;
}
