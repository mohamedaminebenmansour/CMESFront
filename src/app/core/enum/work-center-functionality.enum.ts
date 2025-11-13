// src/app/shared/enums/work-center-functionality.enum.ts
export enum WorkCenterFunctionality {
  Extrusion = 'Extrusion',
  Annealing = 'Annealing',
  Cabling = 'Cabling',
  Jacketing = 'Jacketing',
  Testing = 'Testing',
  Spooling = 'Spooling',
}

export const WORK_CENTER_FUNCTIONALITY_OPTIONS = Object.values(WorkCenterFunctionality);

export const WORK_CENTER_FUNCTIONALITY_LABEL: Record<WorkCenterFunctionality, string> = {
  [WorkCenterFunctionality.Extrusion]: 'Extrusion',
  [WorkCenterFunctionality.Annealing]: 'Annealing',
  [WorkCenterFunctionality.Cabling]: 'Cabling',
  [WorkCenterFunctionality.Jacketing]: 'Jacketing',
  [WorkCenterFunctionality.Testing]: 'Testing',
  [WorkCenterFunctionality.Spooling]: 'Spooling',
};
