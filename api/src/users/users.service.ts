import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { IsNull, Repository } from 'typeorm';
import { RefreshToken } from './refresh-token.entity';
import { Role, User } from './user.entity';
import { PublicUser, toPublicUser } from './user.types';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: email.trim().toLowerCase() },
    });
  }

  async findById(id: number): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async findAuthUser(id: number): Promise<PublicUser | null> {
    const user = await this.findById(id);
    return user ? toPublicUser(user) : null;
  }

  async create(data: {
    email: string;
    passwordHash: string;
    name: string;
    roles?: Role[];
  }): Promise<User> {
    const user = this.usersRepository.create({
      email: data.email.trim().toLowerCase(),
      passwordHash: data.passwordHash,
      name: data.name.trim(),
      roles: data.roles ?? [Role.USER],
      phone: null,
    });
    return this.usersRepository.save(user);
  }

  async updateProfile(id: number, dto: UpdateProfileDto): Promise<PublicUser> {
    const user = await this.getOrFail(id);

    if (dto.name !== undefined) {
      user.name = dto.name.trim();
    }
    if (dto.phone !== undefined) {
      const phone = dto.phone.trim();
      user.phone = phone === '' ? null : phone;
    }

    const saved = await this.usersRepository.save(user);
    return toPublicUser(saved);
  }

  async changePassword(id: number, dto: ChangePasswordDto): Promise<void> {
    const user = await this.getOrFail(id);

    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!valid) {
      throw new BadRequestException('Неверный текущий пароль');
    }

    user.passwordHash = await argon2.hash(dto.newPassword);
    await this.usersRepository.save(user);
    await this.revokeAllRefreshTokens(id);
  }

  async becomeHost(id: number): Promise<PublicUser> {
    const user = await this.getOrFail(id);

    if (!user.roles.includes(Role.HOST) && !user.roles.includes(Role.ADMIN)) {
      user.roles = [...user.roles, Role.HOST];
      await this.usersRepository.save(user);
    }

    return toPublicUser(user);
  }

  async revokeAllRefreshTokens(userId: number): Promise<void> {
    await this.refreshTokensRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async getOrFail(id: number): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }
    return user;
  }
}
