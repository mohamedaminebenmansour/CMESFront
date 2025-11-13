export enum Status {
  Active = 'Active',
  Inactive = 'Inactive',
  Archived = 'Archived',
  Draft = 'Draft',
  Planned = 'Planned',
  Blocked = 'Blocked',
  OnHold = 'OnHold',
  Suspended = 'Suspended'
}
export const STATUS_OPTIONS = Object.values(Status); 
export const STATUS_LABEL: Record<Status, string> = {
  [Status.Active]: 'Active',
  [Status.Inactive]: 'Inactive',
  [Status.Archived]: 'Archived',
  [Status.Draft]: 'Draft',
  [Status.Planned]: 'Planned',
  [Status.Blocked]: 'Blocked',
  [Status.OnHold]: 'On Hold',
  [Status.Suspended]: 'Suspended'
};
