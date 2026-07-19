import { NextFunction, Request, Response } from 'express';
import { parseQueryRecord } from '@Common/query/parse-query.util';
import {
  PARSED_QUERY_REQUEST_KEY,
  ParsedQuery,
} from '@Common/query/parsed-query.types';

export type RequestWithParsedQuery = Request & {
  [PARSED_QUERY_REQUEST_KEY]?: ParsedQuery;
};

function isPlainQueryObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parse ParsedQuery from req.query before Nest pipes/controllers run. */
export function parseQueryMiddleware(
  req: RequestWithParsedQuery,
  _res: Response,
  next: NextFunction,
) {
  try {
    const source = isPlainQueryObject(req.query)
      ? (req.query as Record<string, unknown>)
      : {};

    req[PARSED_QUERY_REQUEST_KEY] = parseQueryRecord(source);
    next();
  } catch (error) {
    next(error);
  }
}
