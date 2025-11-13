export enum TimeZoneId {
  UTC = 'UTC',

  // Europe / Africa (EMEA)
  Europe_London = 'Europe_London',
  Europe_Dublin = 'Europe_Dublin',
  Europe_Lisbon = 'Europe_Lisbon',
  Europe_Paris = 'Europe_Paris',
  Europe_Berlin = 'Europe_Berlin',
  Europe_Madrid = 'Europe_Madrid',
  Europe_Rome = 'Europe_Rome',
  Europe_Amsterdam = 'Europe_Amsterdam',
  Europe_Stockholm = 'Europe_Stockholm',
  Europe_Athens = 'Europe_Athens',
  Europe_Istanbul = 'Europe_Istanbul',
  Europe_Moscow = 'Europe_Moscow',
  Africa_Casablanca = 'Africa_Casablanca',
  Africa_Algiers = 'Africa_Algiers',
  Africa_Tunis = 'Africa_Tunis',
  Africa_Cairo = 'Africa_Cairo',
  Africa_Johannesburg = 'Africa_Johannesburg',

  // Middle East / Asia
  Asia_Dubai = 'Asia_Dubai',
  Asia_Tehran = 'Asia_Tehran',
  Asia_Karachi = 'Asia_Karachi',
  Asia_Kolkata = 'Asia_Kolkata',
  Asia_Dhaka = 'Asia_Dhaka',
  Asia_Bangkok = 'Asia_Bangkok',
  Asia_Jakarta = 'Asia_Jakarta',
  Asia_Singapore = 'Asia_Singapore',
  Asia_Hong_Kong = 'Asia_Hong_Kong',
  Asia_Shanghai = 'Asia_Shanghai',
  Asia_Taipei = 'Asia_Taipei',
  Asia_Tokyo = 'Asia_Tokyo',
  Asia_Seoul = 'Asia_Seoul',

  // Oceania
  Australia_Perth = 'Australia_Perth',
  Australia_Adelaide = 'Australia_Adelaide',
  Australia_Sydney = 'Australia_Sydney',
  Pacific_Auckland = 'Pacific_Auckland',

  // Americas
  America_St_Johns = 'America_St_Johns',
  America_Halifax = 'America_Halifax',
  America_New_York = 'America_New_York',
  America_Chicago = 'America_Chicago',
  America_Denver = 'America_Denver',
  America_Phoenix = 'America_Phoenix',
  America_Los_Angeles = 'America_Los_Angeles',
  America_Anchorage = 'America_Anchorage',
  Pacific_Honolulu = 'Pacific_Honolulu',
  America_Mexico_City = 'America_Mexico_City',
  America_Bogota = 'America_Bogota',
  America_Lima = 'America_Lima',
  America_Santiago = 'America_Santiago',
  America_Sao_Paulo = 'America_Sao_Paulo',
  America_Argentina_Buenos_Aires = 'America_Argentina_Buenos_Aires',
}

export const TIME_ZONE_ID_OPTIONS: TimeZoneId[] = Object.values(TimeZoneId);

// libellés = strictement la valeur (avec _)
export const TIME_ZONE_ID_LABEL: Record<TimeZoneId, string> =
  TIME_ZONE_ID_OPTIONS.reduce((acc, v) => { acc[v] = v; return acc; }, {} as Record<TimeZoneId, string>);
