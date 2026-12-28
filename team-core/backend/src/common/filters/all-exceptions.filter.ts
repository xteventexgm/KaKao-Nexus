import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuditService } from '../../modules/audit/audit.service';
import { AuthUser } from '../types/auth-user.interface';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly auditService: AuditService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { traceId?: string; user?: AuthUser }>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const rawResponse =
      exception instanceof HttpException ? exception.getResponse() : 'Internal server error';

    const message =
      typeof rawResponse === 'string'
        ? rawResponse
        : typeof rawResponse === 'object' && rawResponse !== null && 'message' in rawResponse
          ? (rawResponse as { message: unknown }).message
          : 'Error inesperado';

    const traceId = req.traceId ?? (req.headers['x-trace-id'] as string | undefined) ?? 'unknown';

    if (status === HttpStatus.FORBIDDEN) {
      void this.auditService
        .record({
          actorId: req.user?.sub ?? null,
          role: req.user?.role ?? null,
          siteId: req.user?.siteId ?? null,
          action: 'ACCESS_DENIED',
          entityType: 'http_endpoint',
          entityId: `${req.method} ${req.originalUrl}`,
          afterJson: { reason: message, status },
          ip: req.ip,
          traceId,
        })
        .catch((err) => {
          this.logger.warn(`No se pudo registrar auditoría 403: ${String(err)}`);
        });
    }

    if (status >= 500) {
      this.logger.error(
        `Unhandled error [${traceId}] ${req.method} ${req.originalUrl}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const extraFields: Record<string, unknown> = {};
    if (typeof rawResponse === 'object' && rawResponse !== null) {
      for (const [k, v] of Object.entries(rawResponse as Record<string, unknown>)) {
        if (k !== 'message' && k !== 'statusCode' && k !== 'error') {
          extraFields[k] = v;
        }
      }
    }

    res.status(status).json({
      statusCode: status,
      error: exception instanceof HttpException ? exception.name : 'InternalServerError',
      message,
      ...extraFields,
      path: req.originalUrl,
      trace_id: traceId,
      timestamp: new Date().toISOString(),
    });
  }
}
