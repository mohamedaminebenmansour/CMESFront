// src/app/core/enum/classification-category.enum.ts
export enum ClassificationCategory {
  Technical  = 'Technical',
  Planning   = 'Planning',
  Quality    = 'Quality',
  Logistics  = 'Logistics',
  Costing    = 'Costing',
  HSE        = 'HSE',
}

export const CLASSIFICATION_CATEGORY_OPTIONS = Object.values(ClassificationCategory);

// Human labels
export const CLASSIFICATION_CATEGORY_LABEL: Record<ClassificationCategory, string> = {
  [ClassificationCategory.Technical]:  'Technical (100)',
  [ClassificationCategory.Planning]:   'Planning (200)',
  [ClassificationCategory.Quality]:    'Quality (300)',
  [ClassificationCategory.Logistics]:  'Logistics (400)',
  [ClassificationCategory.Costing]:    'Costing (500)',
  [ClassificationCategory.HSE]:        'HSE (600)',
};

// Optional: SAP code mapping if you need to show/compute it
export const CLASSIFICATION_CATEGORY_SAP: Record<ClassificationCategory, string> = {
  [ClassificationCategory.Technical]:  '100',
  [ClassificationCategory.Planning]:   '200',
  [ClassificationCategory.Quality]:    '300',
  [ClassificationCategory.Logistics]:  '400',
  [ClassificationCategory.Costing]:    '500',
  [ClassificationCategory.HSE]:        '600',
};
