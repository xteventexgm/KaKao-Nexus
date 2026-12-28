import { BadRequestException } from '@nestjs/common';
import { DocumentsService } from '../../src/modules/documents/documents.service';
import { EnvService } from '../../src/config/env.service';
import { PrismaService } from '../../src/infra/prisma/prisma.service';
import { AuditService } from '../../src/modules/audit/audit.service';

describe('DocumentsService (MIME & SHA-256)', () => {
  const env = { uploadDir: './tmp/test-uploads' } as EnvService;
  const prisma = {} as PrismaService;
  const audit = { record: jest.fn() } as unknown as AuditService;
  const service = new DocumentsService(prisma, env, audit);

  it('calcula hash SHA-256 determinista', () => {
    const buf = Buffer.from('kakao-nexus-evidence');
    const hash1 = service.computeSha256(buf);
    const hash2 = service.computeSha256(buf);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).toBe(hash2);
  });

  it('acepta image/png y rechaza MIME no permitido o archivo > 5 MB', () => {
    expect(() =>
      service.validateFile({
        mimetype: 'image/png',
        size: 1024,
        buffer: Buffer.from('png'),
      } as Express.Multer.File),
    ).not.toThrow();

    expect(() =>
      service.validateFile({
        mimetype: 'application/x-msdownload',
        size: 1024,
        buffer: Buffer.from('exe'),
      } as Express.Multer.File),
    ).toThrow(BadRequestException);

    expect(() =>
      service.validateFile({
        mimetype: 'application/pdf',
        size: 6 * 1024 * 1024,
        buffer: Buffer.from('big'),
      } as Express.Multer.File),
    ).toThrow(BadRequestException);
  });
});
