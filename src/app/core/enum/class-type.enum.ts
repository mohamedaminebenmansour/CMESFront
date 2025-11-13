// src/app/core/enum/class-type.enum.ts
export enum ClassType {
  Material_001 = 'Material_001',
  Equipment_002 = 'Equipment_002',
  FunctionalLocation_003 = 'FunctionalLocation_003',
  Document_017 = 'Document_017',
  Batch_ClientLevel_022 = 'Batch_ClientLevel_022',
  Batch_PlantLevel_023 = 'Batch_PlantLevel_023',
  VariantClass_300 = 'VariantClass_300',
  ReleaseStrategy_032 = 'ReleaseStrategy_032',
  Permit_049 = 'Permit_049'
}

export const CLASS_TYPE_OPTIONS = Object.values(ClassType);

export const CLASS_TYPE_LABEL: Record<ClassType, string> = {
  [ClassType.Material_001]: 'Material (001)',
  [ClassType.Equipment_002]: 'Equipment (002)',
  [ClassType.FunctionalLocation_003]: 'Functional Location (003)',
  [ClassType.Document_017]: 'Document (017)',
  [ClassType.Batch_ClientLevel_022]: 'Batch – Client level (022)',
  [ClassType.Batch_PlantLevel_023]: 'Batch – Plant level (023)',
  [ClassType.VariantClass_300]: 'Variant Class (300)',
  [ClassType.ReleaseStrategy_032]: 'Release Strategy (032)',
  [ClassType.Permit_049]: 'Permit (049)'
};
