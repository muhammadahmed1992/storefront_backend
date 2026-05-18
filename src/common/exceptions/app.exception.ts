import { HttpException, HttpStatus } from '@nestjs/common';

export class AppException extends HttpException {
  public readonly validationObject: any;

  constructor(
    message: string,
    status: HttpStatus = HttpStatus.NOT_FOUND,
    validationObject: any = null,
  ) {
    super(message, status);
    this.validationObject = validationObject;
  }
}