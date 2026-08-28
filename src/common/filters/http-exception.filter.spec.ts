import { ArgumentsHost, BadRequestException, HttpStatus } from '@nestjs/common';
import { HttpExceptionFilter, UNEXPECTED_ERROR_MESSAGE } from './http-exception.filter';
import { AppException } from '../exceptions/app.exception';

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  function createHost(request: Record<string, unknown> = {}) {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });

    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status, json }),
        getRequest: () => ({
          method: 'POST',
          url: '/api/orders',
          ip: '127.0.0.1',
          ...request,
        }),
      }),
    } as unknown as ArgumentsHost;

    return { host, status, json };
  }

  it('preserves HttpException client messages', () => {
    const { host, status, json } = createHost();

    filter.catch(new BadRequestException('Only cash on delivery is supported.'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'Only cash on delivery is supported.',
      data: {},
      meta: {
        page: null,
        validationObject: null,
      },
    });
  });

  it('preserves AppException validation details', () => {
    const { host, json } = createHost();
    const validationObject = { email: ['must be an email'] };

    filter.catch(
      new AppException('Validation failed', HttpStatus.BAD_REQUEST, validationObject),
      host,
    );

    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'Validation failed',
      data: {},
      meta: {
        page: null,
        validationObject,
      },
    });
  });

  it('does not expose raw messages for unexpected errors', () => {
    const { host, status, json } = createHost();

    filter.catch(new Error('relation "orders" does not exist'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: UNEXPECTED_ERROR_MESSAGE,
      data: {},
      meta: {
        page: null,
        validationObject: null,
      },
    });
  });
});
