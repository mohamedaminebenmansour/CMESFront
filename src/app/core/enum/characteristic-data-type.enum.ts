export enum CharacteristicDataType {
  Numeric = 'Numeric',
  Text = 'Text',
  Date = 'Date',
  Boolean = 'Boolean'
}

export const CHARACTERISTIC_DATA_TYPE_OPTIONS = Object.values(CharacteristicDataType);

export const CHARACTERISTIC_DATA_TYPE_LABEL: Record<CharacteristicDataType, string> = {
  [CharacteristicDataType.Numeric]: 'Numeric',
  [CharacteristicDataType.Text]: 'Text',
  [CharacteristicDataType.Date]: 'Date',
  [CharacteristicDataType.Boolean]: 'Boolean'
};