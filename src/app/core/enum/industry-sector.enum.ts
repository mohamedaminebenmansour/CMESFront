export enum IndustrySector {
  Automotive = 'Automotive',
  Chemical = 'Chemical',
  Electronics = 'Electronics',
  FoodAndBeverage = 'FoodAndBeverage',
  Textile = 'Textile',
  Mechanical = 'Mechanical'
}
export const SECTOR_OPTIONS = Object.values(IndustrySector);
export const SECTOR_LABEL: Record<IndustrySector, string> = {
  [IndustrySector.Automotive]: 'Automotive',
  [IndustrySector.Chemical]: 'Chemical',
  [IndustrySector.Electronics]: 'Electronics',
  [IndustrySector.FoodAndBeverage]: 'Food & Beverage',
  [IndustrySector.Textile]: 'Textile',
  [IndustrySector.Mechanical]: 'Mechanical'
};
