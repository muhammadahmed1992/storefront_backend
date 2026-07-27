import { ArgumentMetadata, Injectable, PipeTransform } from '@nestjs/common';
import { Request } from 'express';
import { emptyParsedQuery, stripParsedQueryParams } from '@Common/query/parse-query.util';
import {
  PARSED_QUERY_REQUEST_KEY,
  ParsedQuery,
} from '@Common/query/parsed-query.types';

/** Strips ParsedQuery-owned keys so ValidationPipe validates business DTO fields only. */
@Injectable()
export class StripParsedQueryPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'query' || metadata.data !== undefined) {
      return value;
    }

    if (!isPlainQueryObject(value)) {
      return value;
    }

    return stripParsedQueryParams(value);
  }
}

function isPlainQueryObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getParsedQueryFromRequest(request: Request): ParsedQuery {
  const parsed = (request as Request & {
    [PARSED_QUERY_REQUEST_KEY]?: ParsedQuery;
  })[PARSED_QUERY_REQUEST_KEY];
  return parsed ?? emptyParsedQuery();
}

/** @deprecated Use StripParsedQueryPipe — parsing happens in parseQueryMiddleware. */
export const ParseQueryPipe = StripParsedQueryPipe;
