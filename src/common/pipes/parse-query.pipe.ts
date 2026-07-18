import {
  ArgumentMetadata,
  Inject,
  Injectable,
  PipeTransform,
  Scope,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { Request } from 'express';
import { emptyParsedQuery, parseQueryRecord } from '@Common/query/parse-query.util';
import {
  PARSED_QUERY_REQUEST_KEY,
  ParsedQuery,
} from '@Common/query/parsed-query.types';

type RequestWithParsedQuery = Request & {
  [PARSED_QUERY_REQUEST_KEY]?: ParsedQuery;
};

@Injectable({ scope: Scope.REQUEST })
export class ParseQueryPipe implements PipeTransform {
  constructor(@Inject(REQUEST) private readonly request: RequestWithParsedQuery) {}

  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'query' || metadata.data !== undefined) {
      return value;
    }

    if (!this.request[PARSED_QUERY_REQUEST_KEY]) {
      const source = isPlainQueryObject(value) ? value : this.request.query;
      this.request[PARSED_QUERY_REQUEST_KEY] = parseQueryRecord(
        source as Record<string, unknown>,
      );
    }

    return value;
  }
}

function isPlainQueryObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getParsedQueryFromRequest(request: Request): ParsedQuery {
  const parsed = (request as RequestWithParsedQuery)[PARSED_QUERY_REQUEST_KEY];
  return parsed ?? emptyParsedQuery();
}
