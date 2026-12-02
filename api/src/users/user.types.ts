import { User, UserStatus } from '../users/user.entity';

export interface PublicUser {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  roles: User['roles'];
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    roles: user.roles,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
