import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { AppException } from '../exceptions/app.exception';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let userMessage = 'An unexpected error occurred.';
    let validationDetails: any = null;

    // 1. Handle our custom application exceptions
    if (exception instanceof AppException) {
      statusCode = exception.getStatus();
      userMessage = exception.message;
      validationDetails = exception.validationObject; // Catches rate limiter details, specific codes, etc.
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

    // Return the response perfectly following your contract
    response.status(statusCode).json({
      statusCode,
      message: userMessage,
      data: {},
      meta: {
        page: null,
        validationObject: validationDetails, // Appends your custom codes or field arrays here
      },
    });
  }
}