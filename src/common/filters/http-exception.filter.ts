import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AppException } from '../exceptions/app.exception';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let userMessage = 'An unexpected error occurred.';
    let validationDetails: any = null;

    // 1. Handle our custom application exceptions
    if (exception instanceof AppException) {
      statusCode = exception.getStatus();
      userMessage = exception.message;
      validationDetails = exception.validationObject;
    } 
    // 2. Handle built-in NestJS HttpExceptions (like 404 routing or basic Throttler exceptions)
    else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resResponse = exception.getResponse();

      if (typeof resResponse === 'string') {
        userMessage = resResponse;
      } else if (typeof resResponse === 'object' && resResponse !== null) {
        const msg = (resResponse as any).message;
        if (Array.isArray(msg)) {
          userMessage = 'Validation failed for the requested fields.';
          validationDetails = msg;
        } else if (typeof msg === 'string') {
          userMessage = msg;
        }
      }
    } else if (exception instanceof Error) {
      userMessage = exception.message;
    }

    // Log the error with context
    const { method, url, ip } = request;
    const tenantId = (request as any).tenant?.id || 'N/A';
    const userId = (request as any).user?.id || 'Anonymous';

    if (statusCode >= 500) {
      // Server errors - log with full stack trace
      this.logger.error(
        `✖ [${method}] ${url} | Status: ${statusCode} | Tenant: ${tenantId} | User: ${userId} | IP: ${ip} | Error: ${userMessage}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else if (statusCode >= 400) {
      // Client errors - log as warning
      this.logger.warn(
        `⚠ [${method}] ${url} | Status: ${statusCode} | Tenant: ${tenantId} | User: ${userId} | IP: ${ip} | Error: ${userMessage}`,
      );
    }

    // Return the response perfectly following your contract
    response.status(statusCode).json({
      statusCode,
      message: userMessage,
      data: {},
      meta: {
        page: null,
        validationObject: validationDetails,
      },
    });
  }
}