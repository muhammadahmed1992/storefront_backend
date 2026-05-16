import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// 1. Define the structural contract for pagination metadata
export interface PageMeta {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}

// 2. Define the global API wrapper structure
export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  meta: {
    page: PageMeta | null;
    validationObject: any[] | null;
  };
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    const response = context.switchToHttp().getResponse();
    const statusCode = response.statusCode;

    return next.handle().pipe(
      map((payload) => {
        let cleanData = payload;
        let pageMeta: PageMeta | null = null;
        let responseMessage = 'Operation completed successfully.';

        // Extract metadata if the controller explicitly forwards a paginated structure
        if (payload && typeof payload === 'object') {
          if ('data' in payload) {
            cleanData = payload.data;
          }
          if ('meta' in payload && payload.meta?.page) {
            pageMeta = payload.meta.page;
          }
          if ('message' in payload && typeof payload.message === 'string') {
            responseMessage = payload.message;
          }
        }

        return {
          statusCode,
          message: responseMessage,
          data: cleanData !== undefined ? cleanData : {},
          meta: {
            page: pageMeta,
            validationObject: null,
          },
        };
      }),
    );
  }
}