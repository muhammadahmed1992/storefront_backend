export class OrderCreatedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly orderId: number,
    public readonly orderNumber: string,
    public readonly customerEmail: string,
    public readonly customerName: string,
    public readonly orderTotal: number,
    public readonly currencyCode: string,
    public readonly orderSummary: string,
  ) {}
}

export class OrderStatusChangedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly orderId: number,
    public readonly orderNumber: string,
    public readonly customerEmail: string,
    public readonly customerName: string,
    public readonly previousStatus: string | null,
    public readonly nextStatus: string,
    public readonly orderTotal: number,
    public readonly currencyCode: string,
    public readonly trackingNumber?: string | null,
  ) {}
}

export class OrderPaymentFailedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly orderId: number,
    public readonly orderNumber: string,
    public readonly customerEmail: string,
    public readonly customerName: string,
    public readonly orderTotal: number,
    public readonly currencyCode: string,
  ) {}
}

export class OrderPaymentSuccessEvent {
  constructor(
    public readonly tenantId: number,
    public readonly orderId: number,
    public readonly orderNumber: string,
    public readonly customerEmail: string,
    public readonly customerName: string,
    public readonly orderTotal: number,
    public readonly currencyCode: string,
  ) {}
}

export class OrderRefundedEvent {
  constructor(
    public readonly tenantId: number,
    public readonly orderId: number,
    public readonly orderNumber: string,
    public readonly customerEmail: string,
    public readonly customerName: string,
    public readonly orderTotal: number,
    public readonly currencyCode: string,
  ) {}
}
