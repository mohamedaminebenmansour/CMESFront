// routing-status.enums.ts
export enum RoutingStatus {
  CreationPhase   = 'CreationPhase',
  ReleasedPhase   = 'ReleasedPhase',
  Released        = 'Released',
  OnHold          = 'OnHold',
  UnderReview     = 'UnderReview',
  Checked         = 'Checked',
  AwaitingRelease = 'AwaitingRelease',
  InChange        = 'InChange',
  Blocked         = 'Blocked',
  Obsolete        = 'Obsolete',
  DeletionFlagged = 'DeletionFlagged',
  Archived        = 'Archived'
}

export const ROUTING_STATUS_OPTIONS = Object.values(RoutingStatus);

export const ROUTING_STATUS_LABEL: Record<RoutingStatus, string> = {
  [RoutingStatus.CreationPhase]:   'Creation Phase',
  [RoutingStatus.ReleasedPhase]:   'Released Phase',
  [RoutingStatus.Released]:        'Released',
  [RoutingStatus.OnHold]:          'On Hold',
  [RoutingStatus.UnderReview]:     'Under Review',
  [RoutingStatus.Checked]:         'Checked',
  [RoutingStatus.AwaitingRelease]: 'Awaiting Release',
  [RoutingStatus.InChange]:        'In Change',
  [RoutingStatus.Blocked]:         'Blocked',
  [RoutingStatus.Obsolete]:        'Obsolete',
  [RoutingStatus.DeletionFlagged]: 'Deletion Flagged',
  [RoutingStatus.Archived]:        'Archived'
};
