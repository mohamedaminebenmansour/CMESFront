// src/app/shared/enums/work-center-category.enum.ts
export enum WorkCenterCategory {
  Machine = 'Machine',
  Machine_group = 'Machine_group',
  Labor = 'Labor',
  Labor_group = 'Labor_group',
  Plant_maintenance = 'Plant_maintenance',
  Production_line = 'Production_line',
}

export const WORK_CENTER_CATEGORY_OPTIONS = Object.values(WorkCenterCategory);

export const WORK_CENTER_CATEGORY_LABEL: Record<WorkCenterCategory, string> = {
  [WorkCenterCategory.Machine]: 'Machine',
  [WorkCenterCategory.Machine_group]: 'Machine group',
  [WorkCenterCategory.Labor]: 'Labor',
  [WorkCenterCategory.Labor_group]: 'Labor group',
  [WorkCenterCategory.Plant_maintenance]: 'Plant maintenance',
  [WorkCenterCategory.Production_line]: 'Production line',
};
