export class CustomerRegisteredEvent {
  constructor(
    public readonly tenantId: number,
    public readonly userId: number,
    public readonly email: string,
    public readonly firstName: string | null,
    public readonly otp: string,
    public readonly expiryMinutes: number,
  ) {}
}

export class EmailVerificationRequestedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly userId: number,
    public readonly email: string,
    public readonly firstName: string | null,
    public readonly otp: string,
    public readonly expiryMinutes: number,
  ) {}
}

export class PasswordResetRequestedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly userId: number,
    public readonly email: string,
    public readonly firstName: string | null,
    public readonly resetToken: string,
    public readonly expiryMinutes: number,
  ) {}
}

export class PasswordChangedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly userId: number,
    public readonly email: string,
    public readonly firstName: string | null,
  ) {}
}

export class EmailChangedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly userId: number,
    public readonly email: string,
    public readonly newEmail: string,
    public readonly firstName: string | null,
  ) {}
}
