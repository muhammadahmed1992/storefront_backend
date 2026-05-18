import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const { method, url, ip } = request;
    const startTime = Date.now();

    const tenantId = (request as any).tenantId || 'N/A';
    const userId = (request as any).user?.id || 'Anonymous';

    this.logger.log(
      `→ [${method}] ${url} | Tenant: ${tenantId} | User: ${userId} | IP: ${ip}`,
    );

    return next.handle().pipe(
      tap({
        next: () => {
          const duration = Date.now() - startTime;
          const { statusCode } = response;
          this.logger.log(
            `← [${method}] ${url} | Status: ${statusCode} | Duration: ${duration}ms`,
          );
        },
        error: (error) => {
          const duration = Date.now() - startTime;
          const statusCode = error.status || 500;
          this.logger.error(
            `✖ [${method}] ${url} | Status: ${statusCode} | Duration: ${duration}ms | Error: ${error.message}`,
          );
        },
      }),
    );
  }
}
