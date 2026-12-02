import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from './audit-log.entity';

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
  ) {}

  async log(params: {
    actorId: number | null;
    action: string;
    entity: string;
    entityId: string | number;
    meta?: Record<string, unknown> | null;
    ip?: string | null;
  }): Promise<void> {
    const entry = this.auditRepository.create({
      actorId: params.actorId,
      action: params.action,
      entity: params.entity,
      entityId: String(params.entityId),
      meta: params.meta ?? null,
      ip: params.ip ?? null,
    });
    await this.auditRepository.save(entry);
  }
}
