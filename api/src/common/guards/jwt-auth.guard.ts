import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { OPTIONAL_AUTH_KEY } from '../decorators/optional-auth.decorator';
import { UsersService } from '../../users/users.service';
import { PublicUser } from '../../users/user.types';
import { UserStatus } from '../../users/user.entity';

interface JwtPayload {
  sub: number;
  roles?: string[];
}

type AuthenticatedRequest = Request & { user?: PublicUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const optional = this.reflector.getAllAndOverride<boolean>(
      OPTIONAL_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      if (optional) {
        return true;
      }
      throw new UnauthorizedException('Требуется авторизация');
    }

    const token = header.slice('Bearer '.length).trim();
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      if (optional) {
        return true;
      }
      throw new UnauthorizedException('Недействительный токен');
    }

    const user = await this.usersService.findAuthUser(payload.sub);
    if (!user || user.status === UserStatus.BANNED) {
      if (optional) {
        return true;
      }
      throw new UnauthorizedException('Доступ запрещён');
    }

    request.user = user;
    return true;
  }
}
