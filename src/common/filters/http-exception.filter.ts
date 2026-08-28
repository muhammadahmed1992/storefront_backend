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

type RequestWithContext = Request & {
  tenant?: { id?: number };
  user?: { id?: number };
};

export const UNEXPECTED_ERROR_MESSAGE = 'An unexpected error occurred.';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithContext>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let userMessage = UNEXPECTED_ERROR_MESSAGE;
    let validationDetails: unknown = null;

    if (exception instanceof AppException) {
      statusCode = exception.getStatus();
      userMessage = exception.message;
      validationDetails = exception.validationObject;
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resResponse = exception.getResponse();

      if (typeof resResponse === 'string') {
        userMessage = resResponse;
      } else if (typeof resResponse === 'object' && resResponse !== null) {
        const msg = (resResponse as { message?: string | string[] }).message;
        if (Array.isArray(msg)) {
          userMessage = 'Validation failed for the requested fields.';
          validationDetails = msg;
        } else if (typeof msg === 'string') {
          userMessage = msg;
        }
      }
    }

    const internalMessage =
      exception instanceof Error ? exception.message : String(exception);

    const { method, url, ip } = request;
    const tenantId = request.tenant?.id ?? null;
    const userId = request.user?.id ?? null;

    const logPayload = {
      method,
      url,
      statusCode,
      tenantId,
      userId,
      ip,
      message: statusCode >= 500 ? internalMessage : userMessage,
    };

    if (statusCode >= 500) {
      this.logger.error({
        ...logPayload,
        stack: exception instanceof Error ? exception.stack : undefined,
      });
    } else if (statusCode >= 400) {
      this.logger.warn(logPayload);
    }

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
