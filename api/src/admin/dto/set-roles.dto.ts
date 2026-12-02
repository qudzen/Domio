import { IsArray, IsEnum } from 'class-validator';
import { Role } from '../../users/user.entity';

export class SetRolesDto {
  @IsArray()
  @IsEnum(Role, { each: true })
  roles: Role[];
}
