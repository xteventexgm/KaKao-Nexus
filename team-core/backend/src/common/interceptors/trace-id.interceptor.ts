import { randomUUID } from 'crypto';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable } from 'rxjs';

@Injectable()
export class TraceIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request & { traceId?: string }>();
    const res = http.getResponse<Response>();

    const incoming = req.headers['x-trace-id'];
    const traceId = typeof incoming === 'string' && incoming.trim() ? incoming.trim() : randomUUID();

    req.traceId = traceId;
    res.setHeader('X-Trace-Id', traceId);

    return next.handle();
  }
}
