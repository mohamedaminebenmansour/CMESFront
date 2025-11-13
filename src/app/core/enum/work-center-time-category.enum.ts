// src/app/shared/enums/work-center-time-category.enum.ts
export enum WorkCenterTimeCategory {
  Setup = 'Setup',
  Machine = 'Machine',
  Labor = 'Labor',
}

export const WORK_CENTER_TIME_CATEGORY_OPTIONS = Object.values(WorkCenterTimeCategory);

export const WORK_CENTER_TIME_CATEGORY_LABEL: Record<WorkCenterTimeCategory, string> = {
  [WorkCenterTimeCategory.Setup]: 'Setup',
  [WorkCenterTimeCategory.Machine]: 'Machine',
  [WorkCenterTimeCategory.Labor]: 'Labor',
};
