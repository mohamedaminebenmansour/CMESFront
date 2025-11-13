export enum Usage {
  Production  = 'Production',
  Engineering = 'Engineering',
  Design      = 'Design'
}

export const USAGE_OPTIONS = Object.values(Usage);

export const USAGE_LABEL: Record<Usage, string> = {
  [Usage.Production]:  'Production',
  [Usage.Engineering]: 'Engineering',
  [Usage.Design]:      'Design'
};