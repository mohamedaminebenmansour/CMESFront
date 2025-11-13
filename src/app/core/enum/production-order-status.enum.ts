// src/app/shared/enum/production-order-status.enum.ts

/** Must match backend (C#) values EXACTLY. */
export enum ProductionOrderStatus {
  Created = 'Created',
  InProgress = 'InProgress',
  Completed = 'Completed',
  Cancelled = 'Cancelled',
}

/** Handy list for selects. */
export const PRODUCTION_ORDER_STATUS_OPTIONS =
  Object.values(ProductionOrderStatus);

/**
 * (Optional) CSS classes per status if you use chips/badges.
 * Keep or remove based on your UI.
 */
export const PRODUCTION_ORDER_STATUS_CLASS: Record<ProductionOrderStatus, string> = {
  [ProductionOrderStatus.Created]: 'status--created',
  [ProductionOrderStatus.InProgress]: 'status--inprogress',
  [ProductionOrderStatus.Completed]: 'status--completed',
  [ProductionOrderStatus.Cancelled]: 'status--cancelled',
};
