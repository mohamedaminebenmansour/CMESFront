// src/app/shared/enums/time-unit.enum.ts
export enum TimeUnit {
  Seconds = 'Seconds',
  Minutes = 'Minutes',
  Hours = 'Hours',
  Days = 'Days', // active si tu l’as côté backend
}

export const TIME_UNIT_OPTIONS = Object.values(TimeUnit);

export const TIME_UNIT_LABEL: Record<TimeUnit, string> = {
  [TimeUnit.Seconds]: 'Seconds',
  [TimeUnit.Minutes]: 'Minutes',
  [TimeUnit.Hours]: 'Hours',
  [TimeUnit.Days]: 'Days',
};
