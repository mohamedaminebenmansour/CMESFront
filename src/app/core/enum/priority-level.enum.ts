// src/app/core/enum/priority-level.enum.ts
export enum PriorityLevel {
  VeryLow  = 'VeryLow',
  Low      = 'Low',
  Medium   = 'Medium',
  High     = 'High',
  VeryHigh = 'VeryHigh',
  Critical = 'Critical',
}

export const PRIORITY_LEVEL_OPTIONS = Object.values(PriorityLevel);

export const PRIORITY_LEVEL_LABEL: Record<PriorityLevel, string> = {
  [PriorityLevel.VeryLow]:  'Very Low (1)',
  [PriorityLevel.Low]:      'Low (2)',
  [PriorityLevel.Medium]:   'Medium (3)',
  [PriorityLevel.High]:     'High (4)',
  [PriorityLevel.VeryHigh]: 'Very High (5)',
  [PriorityLevel.Critical]: 'Critical (6)',
};

// Optional: numeric level if needed
export const PRIORITY_LEVEL_NUMBER: Record<PriorityLevel, number> = {
  [PriorityLevel.VeryLow]:  1,
  [PriorityLevel.Low]:      2,
  [PriorityLevel.Medium]:   3,
  [PriorityLevel.High]:     4,
  [PriorityLevel.VeryHigh]: 5,
  [PriorityLevel.Critical]:  6,
};
