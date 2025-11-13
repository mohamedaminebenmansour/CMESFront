export enum MaterialType {
  RawMaterial = 'RawMaterial',
  SemiFinished = 'SemiFinished',
  FinishedProduct = 'FinishedProduct',
  Scrap = 'Scrap',
  SparePart = 'SparePart',
  Consumable = 'Consumable'
}
export const MATERIAL_TYPE_OPTIONS = Object.values(MaterialType);
export const MATERIAL_TYPE_LABEL: Record<MaterialType, string> = {
  [MaterialType.RawMaterial]: 'Raw Material',
  [MaterialType.SemiFinished]: 'Semi-Finished', 
    [MaterialType.FinishedProduct]: 'Finished Product',
    [MaterialType.Scrap]: 'Scrap',
    [MaterialType.SparePart]: 'Spare Part',
    [MaterialType.Consumable]: 'Consumable',
};