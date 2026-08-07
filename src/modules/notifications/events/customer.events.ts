export class ContactFormSubmittedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly email: string,
    public readonly name: string,
    public readonly subject: string,
    public readonly message: string,
  ) {}
}

export class ContactFormReplyEvent {
  constructor(
    public readonly tenantId: number,
    public readonly email: string,
    public readonly name: string,
    public readonly subject: string,
    public readonly messageBody: string,
  ) {}
}
