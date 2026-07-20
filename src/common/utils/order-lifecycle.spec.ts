import {
  assertValidOrderTransition,
  shouldRestoreInventoryOnCancel,
} from './order-lifecycle';

describe('order-lifecycle', () => {
  describe('assertValidOrderTransition', () => {
    it('allows pending -> processing', () => {
      expect(() => assertValidOrderTransition('pending', 'processing')).not.toThrow();
    });

    it('allows pending -> cancelled', () => {
      expect(() => assertValidOrderTransition('pending', 'cancelled')).not.toThrow();
    });

    it('allows processing -> delivered', () => {
      expect(() => assertValidOrderTransition('processing', 'delivered')).not.toThrow();
    });

    it('allows processing -> cancelled', () => {
      expect(() => assertValidOrderTransition('processing', 'cancelled')).not.toThrow();
    });

    it('allows same-status no-op', () => {
      expect(() => assertValidOrderTransition('cancelled', 'cancelled')).not.toThrow();
    });

    it('rejects delivered -> pending', () => {
      expect(() => assertValidOrderTransition('delivered', 'pending')).toThrow(
        'Invalid order status transition: delivered -> pending.',
      );
    });

    it('rejects delivered -> processing', () => {
      expect(() => assertValidOrderTransition('delivered', 'processing')).toThrow();
    });

    it('allows delivered -> cancelled', () => {
      expect(() => assertValidOrderTransition('delivered', 'cancelled')).not.toThrow();
    });

    it('rejects cancelled -> processing', () => {
      expect(() => assertValidOrderTransition('cancelled', 'processing')).toThrow();
    });

    it('rejects cancelled -> delivered', () => {
      expect(() => assertValidOrderTransition('cancelled', 'delivered')).toThrow();
    });

    it('rejects pending -> delivered', () => {
      expect(() => assertValidOrderTransition('pending', 'delivered')).toThrow();
    });
  });

  describe('shouldRestoreInventoryOnCancel', () => {
    it('restores when moving to cancelled from pending', () => {
      expect(shouldRestoreInventoryOnCancel('pending', 'cancelled')).toBe(true);
    });

    it('restores when moving to cancelled from processing', () => {
      expect(shouldRestoreInventoryOnCancel('processing', 'cancelled')).toBe(true);
    });

    it('does not restore on repeated cancelled update', () => {
      expect(shouldRestoreInventoryOnCancel('cancelled', 'cancelled')).toBe(false);
    });

    it('does not restore when completing an order', () => {
      expect(shouldRestoreInventoryOnCancel('processing', 'delivered')).toBe(false);
    });

    it('restores when revoking a completed order', () => {
      expect(shouldRestoreInventoryOnCancel('delivered', 'cancelled')).toBe(true);
    });
  });
});
