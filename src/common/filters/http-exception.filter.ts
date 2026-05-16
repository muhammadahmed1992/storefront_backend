import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    // Determine status code
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    // Extract message and handle validation array errors
    let userMessage = 'An unexpected error occurred.';
    let validationMessages: string[] | null = null;

    if (exception instanceof HttpException) {
      const resResponse = exception.getResponse();

      if (typeof resResponse === 'string') {
        userMessage = resResponse;
      } else if (typeof resResponse === 'object' && resResponse !== null) {
        const msg = (resResponse as any).message;
        
        if (Array.isArray(msg)) {
          // This catches class-validator validation array messages
          userMessage = 'Validation failed for the requested fields.';
          validationMessages = msg;
        } else if (typeof msg === 'string') {
          userMessage = msg;
        }
      }
    } else if (exception instanceof Error) {
      userMessage = exception.message;
    }

    // Return the response structured exactly to match your API contract
    response.status(statusCode).json({
      statusCode,
      message: userMessage,
      data: {}, // Always an empty object on failure
      meta: {
        page: null,
        validationObject: validationMessages, // Array of strings populated during validation failures
      },
    });
  }
}