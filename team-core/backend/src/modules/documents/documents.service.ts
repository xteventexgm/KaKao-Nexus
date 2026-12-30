import { createHash, randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EnvService } from '../../config/env.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';

export const ALLOWED_DOCUMENT_MIMES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'application/pdf',
]);
export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;

export interface UploadMeta {
  siteId?: string;
  entityType?: string;
  entityId?: string;
}

@Injectable()
export class DocumentsService {
  private readonly baseDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
    private readonly auditService: AuditService,
  ) {
    this.baseDir = resolve(process.cwd(), this.env.uploadDir);
    if (!existsSync(this.baseDir)) {
      mkdirSync(this.baseDir, { recursive: true });
    }
  }

  validateFile(file: Express.Multer.File | undefined): void {
    if (!file || !file.buffer) {
      throw new BadRequestException('Archivo requerido en campo "file"');
    }
    if (!ALLOWED_DOCUMENT_MIMES.has(file.mimetype)) {
      throw new BadRequestException(
        `Tipo MIME no permitido (${file.mimetype}). Permitidos: image/jpeg, image/png, application/pdf`,
      );
    }
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      throw new BadRequestException('El archivo excede el límite máximo de 5 MB');
    }
  }

  computeSha256(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex');
  }

  async upload(
    file: Express.Multer.File | undefined,
    meta: UploadMeta,
    actor: AuthUser,
    ip?: string,
    traceId?: string,
  ) {
    this.validateFile(file);
    const safeFile = file!;
    const sha256Hash = this.computeSha256(safeFile.buffer);
    const storageKey = `${randomUUID()}-${safeFile.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const fullPath = join(this.baseDir, storageKey);

    writeFileSync(fullPath, safeFile.buffer);

    const siteId = meta.siteId ?? actor.siteId ?? null;
    const doc = await this.prisma.document.create({
      data: {
        uploadedBy: actor.sub,
        siteId,
        entityType: meta.entityType ?? null,
        entityId: meta.entityId ?? null,
        originalName: safeFile.originalname,
        mimeType: safeFile.mimetype,
        sizeBytes: safeFile.size,
        sha256Hash,
        storageKey,
      },
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId,
      action: 'DOCUMENT_UPLOADED',
      entityType: 'documents',
      entityId: doc.id,
      afterJson: { originalName: doc.originalName, mimeType: doc.mimeType, sha256Hash },
      ip,
      traceId,
    });

    return doc;
  }

  async findAll(
    user: AuthUser,
    filters: { siteId?: string; entityType?: string; entityId?: string; limit?: number; offset?: number },
  ) {
    let effectiveSiteId = filters.siteId;
    if (!GLOBAL_SCOPE_ROLES.has(user.role)) {
      if (filters.siteId && filters.siteId !== user.siteId) {
        throw new ForbiddenException(`Acceso cross-sede denegado a ${filters.siteId}`);
      }
      effectiveSiteId = user.siteId ?? '__none__';
    }

    const take = Math.min(Math.max(filters.limit ?? 50, 1), 200);
    const skip = Math.max(filters.offset ?? 0, 0);
    const where = {
      ...(effectiveSiteId ? { siteId: effectiveSiteId } : {}),
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
      ...(filters.entityId ? { entityId: filters.entityId } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        include: {
          uploader: { select: { id: true, fullName: true, email: true, role: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        skip,
      }),
      this.prisma.document.count({ where }),
    ]);

    return { items, total, limit: take, offset: skip };
  }

  async getMetadata(id: string, user: AuthUser) {
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) {
      throw new NotFoundException(`Documento ${id} no encontrado`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(user.role) && doc.siteId && doc.siteId !== user.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado al documento ${id}`);
    }
    return doc;
  }

  async getFileContent(id: string, user: AuthUser) {
    const doc = await this.getMetadata(id, user);
    const fullPath = join(this.baseDir, doc.storageKey);
    if (!existsSync(fullPath)) {
      throw new NotFoundException('Archivo físico no encontrado en almacenamiento');
    }
    return { doc, buffer: readFileSync(fullPath) };
  }
}
