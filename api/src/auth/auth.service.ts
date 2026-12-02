import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import {
  DataSource,
  EntityManager,
  IsNull,
  LessThan,
  Repository,
} from 'typeorm';
import { RefreshToken } from '../users/refresh-token.entity';
import { User, UserStatus } from '../users/user.entity';
import { PublicUser, toPublicUser } from '../users/user.types';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

interface RotationRejection {
  rejected: true;
  message: string;
  forbidden?: boolean;
}

function isRotationRejection(
  value: AuthResult | RotationRejection,
): value is RotationRejection {
  return 'rejected' in value;
}

interface RefreshPayload {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent: string | null;
  ip: string | null;
}

const REFRESH_TOKEN_BYTES = 48;
const MAX_CHAIN_LENGTH = 100;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResult> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email уже зарегистрирован');
    }

    const passwordHash = await argon2.hash(dto.password);
    const user = await this.usersService.create({
      email: dto.email,
      passwordHash,
      name: dto.name,
    });

    return this.issueTokens(user, meta);
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    if (user.status === UserStatus.BANNED) {
      throw new ForbiddenException('Аккаунт заблокирован');
    }

    // Чистим просроченные refresh-токены этого пользователя при успешном логине.
    await this.refreshTokensRepository.delete({
      userId: user.id,
      expiresAt: LessThan(new Date()),
    });

    return this.issueTokens(user, meta);
  }

  async refresh(rawToken: string, meta: RequestMeta): Promise<AuthResult> {
    const tokenHash = this.hashToken(rawToken);
    const stored = await this.refreshTokensRepository.findOne({
      where: { tokenHash },
    });

    if (!stored) {
      throw new UnauthorizedException('Недействительный refresh-токен');
    }

    // Токен отозван не ротацией (logout/бан) — повторное использование.
    if (stored.revokedAt && !stored.replacedById) {
      await this.usersService.revokeAllRefreshTokens(stored.userId);
      throw new UnauthorizedException('Refresh-токен отозван');
    }

    return this.performRotation(stored.id, meta);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) {
      return;
    }

    const tokenHash = this.hashToken(rawToken);
    const stored = await this.refreshTokensRepository.findOne({
      where: { tokenHash },
    });
    if (stored && !stored.revokedAt) {
      stored.revokedAt = new Date();
      await this.refreshTokensRepository.save(stored);
    }
  }

  async logoutAll(userId: number): Promise<void> {
    await this.usersService.revokeAllRefreshTokens(userId);
  }

  /**
   * Ротация с защитой от гонки: если токен уже заменён недавно (в пределах
   * REFRESH_GRACE_SECONDS), идём по цепочке replacedById до активного токена
   * и ротируем его. Давно отозванный/отозванный logout-ом токен → отзываем всё.
   */
  private async performRotation(
    startTokenId: number,
    meta: RequestMeta,
  ): Promise<AuthResult> {
    // Отказ с массовым отзывом возвращаем как значение, чтобы транзакция
    // закоммитила отзыв; исключение бросаем уже после коммита.
    const outcome = await this.dataSource.transaction(
      async (manager): Promise<AuthResult | RotationRejection> => {
        const repository = manager.getRepository(RefreshToken);

        let current = await repository.findOne({
          where: { id: startTokenId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!current) {
          throw new UnauthorizedException('Недействительный refresh-токен');
        }

        const graceMs =
          (this.configService.get<number>('REFRESH_GRACE_SECONDS') ?? 20) *
          1000;
        let steps = 0;

        while (current.revokedAt) {
          if (!current.replacedById) {
            await this.revokeAllInManager(manager, current.userId);
            return {
              rejected: true,
              message: 'Refresh-токен уже использован',
            };
          }
          if (Date.now() - current.revokedAt.getTime() > graceMs) {
            await this.revokeAllInManager(manager, current.userId);
            return {
              rejected: true,
              message: 'Срок ротации refresh-токена истёк',
            };
          }

          const next = await repository.findOne({
            where: { id: current.replacedById },
            lock: { mode: 'pessimistic_write' },
          });
          if (!next) {
            await this.revokeAllInManager(manager, current.userId);
            return {
              rejected: true,
              message: 'Цепочка refresh-токенов повреждена',
            };
          }
          current = next;

          steps += 1;
          if (steps > MAX_CHAIN_LENGTH) {
            await this.revokeAllInManager(manager, current.userId);
            return {
              rejected: true,
              message: 'Слишком длинная цепочка refresh',
            };
          }
        }

        if (current.expiresAt.getTime() <= Date.now()) {
          return {
            rejected: true,
            message: 'Срок действия refresh-токена истёк',
          };
        }

        const user = await manager.getRepository(User).findOne({
          where: { id: current.userId },
        });
        if (!user) {
          return { rejected: true, message: 'Пользователь не найден' };
        }
        if (user.status === UserStatus.BANNED) {
          await this.revokeAllInManager(manager, user.id);
          return {
            rejected: true,
            message: 'Аккаунт заблокирован',
            forbidden: true,
          };
        }

        const payload = this.makeRefreshPayload(meta);
        const created = manager.create(RefreshToken, {
          userId: user.id,
          tokenHash: payload.tokenHash,
          userAgent: payload.userAgent,
          ip: payload.ip,
          expiresAt: payload.expiresAt,
          revokedAt: null,
          replacedById: null,
        });
        const saved = await manager.save(created);

        current.revokedAt = new Date();
        current.replacedById = saved.id;
        await manager.save(current);

        const accessToken = await this.signAccessToken(user);
        return {
          accessToken,
          refreshToken: payload.rawToken,
          user: toPublicUser(user),
        };
      },
    );

    if (isRotationRejection(outcome)) {
      if (outcome.forbidden) {
        throw new ForbiddenException(outcome.message);
      }
      throw new UnauthorizedException(outcome.message);
    }

    return outcome;
  }

  private async revokeAllInManager(
    manager: EntityManager,
    userId: number,
  ): Promise<void> {
    await manager
      .getRepository(RefreshToken)
      .update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  private async issueTokens(
    user: User,
    meta: RequestMeta,
  ): Promise<AuthResult> {
    const accessToken = await this.signAccessToken(user);
    const refreshToken = await this.createRefreshToken(user.id, meta);
    return { accessToken, refreshToken, user: toPublicUser(user) };
  }

  private signAccessToken(user: User): Promise<string> {
    return this.jwtService.signAsync({ sub: user.id, roles: user.roles });
  }

  private makeRefreshPayload(meta: RequestMeta): RefreshPayload {
    const rawToken = randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const days = this.configService.get<number>('REFRESH_TTL_DAYS') ?? 30;
    return {
      rawToken,
      tokenHash: this.hashToken(rawToken),
      expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
    };
  }

  private async createRefreshToken(
    userId: number,
    meta: RequestMeta,
  ): Promise<string> {
    const payload = this.makeRefreshPayload(meta);
    const entity = this.refreshTokensRepository.create({
      userId,
      tokenHash: payload.tokenHash,
      userAgent: payload.userAgent,
      ip: payload.ip,
      expiresAt: payload.expiresAt,
      revokedAt: null,
      replacedById: null,
    });
    await this.refreshTokensRepository.save(entity);

    return payload.rawToken;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
