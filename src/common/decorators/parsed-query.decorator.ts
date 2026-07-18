import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { getParsedQueryFromRequest } from '@Common/pipes/parse-query.pipe';
import { ParsedQuery } from '@Common/query/parsed-query.types';

/** Injects the generic ParsedQuery produced by ParseQueryPipe (for future list endpoints). */
export const ParsedQueryParam = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ParsedQuery => {
    const request = context.switchToHttp().getRequest<Request>();
    return getParsedQueryFromRequest(request);
  },
);
