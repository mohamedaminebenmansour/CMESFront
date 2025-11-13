export enum ProcurementType {
  InhouseProduction = 'InhouseProduction',
  ExternalPurchase = 'ExternalPurchase',
  Subcontracting = 'Subcontracting',
  Consignment = 'Consignment',
  Return = 'Return'
}
export const PROCUREMENT_OPTIONS = Object.values(ProcurementType);
export const PROCUREMENT_LABEL: Record<ProcurementType, string> = {
  [ProcurementType.InhouseProduction]: 'In-house Production',
  [ProcurementType.ExternalPurchase]: 'External Purchase',
  [ProcurementType.Subcontracting]: 'Subcontracting',
  [ProcurementType.Consignment]: 'Consignment',
  [ProcurementType.Return]: 'Return'
};