export enum Currency {
  TND = 'TND',
  EUR = 'EUR',
  USD = 'USD',
  GBP = 'GBP',
  MAD = 'MAD',
  DZD = 'DZD',
  EGP = 'EGP',
  TRY = 'TRY',
  SAR = 'SAR',
  AED = 'AED',
  CHF = 'CHF',
  CAD = 'CAD',
  AUD = 'AUD',
  JPY = 'JPY'
}
export const CURRENCY_OPTIONS = Object.values(Currency);
export const CURRENCY_LABEL: Record<Currency, string> = {
  [Currency.TND]: 'TND',
  [Currency.EUR]: 'EUR',
  [Currency.USD]: 'USD',
  [Currency.GBP]: 'GBP',
  [Currency.MAD]: 'MAD',
  [Currency.DZD]: 'DZD',
  [Currency.EGP]: 'EGP',
  [Currency.TRY]: 'TRY',
  [Currency.SAR]: 'SAR',
  [Currency.AED]: 'AED',
  [Currency.CHF]: 'CHF',
  [Currency.CAD]: 'CAD',
  [Currency.AUD]: 'AUD',
  [Currency.JPY]: 'JPY'
};