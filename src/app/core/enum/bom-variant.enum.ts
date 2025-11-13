export enum BomVariant {
   Principal = 'Principal',
   Alternative = 'Alternative',
}
export const BOM_VARIANT_OPTIONS = Object.values(BomVariant); 
export const BOM_VARIANT_LABEL: Record<BomVariant, string> = {
    [BomVariant.Principal]: 'Principal',
    [BomVariant.Alternative]: 'Alternative'
};
