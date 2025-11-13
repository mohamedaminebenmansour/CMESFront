// src/app/shared/enums/process-type.enum.ts
export enum ProcessType {
  Standard = 'Standard',       // modèle générique
  Routing = 'Routing',         // séquence d'opérations de fabrication
  Testing = 'Testing',         // processus de test/QA
  Maintenance = 'Maintenance', // maintenance préventive/corrective
  Quality = 'Quality',         // contrôle qualité
  Packaging = 'Packaging',     // conditionnement/étiquetage
}

// Liste brute (utile pour *ngFor, validations, etc.)
export const PROCESS_TYPE_OPTIONS: ProcessType[] = Object.values(ProcessType);

// Libellés (si tu veux des textes UI distincts)
export const PROCESS_TYPE_LABEL: Record<ProcessType, string> = {
  [ProcessType.Standard]: 'Standard',
  [ProcessType.Routing]: 'Routing',
  [ProcessType.Testing]: 'Testing',
  [ProcessType.Maintenance]: 'Maintenance',
  [ProcessType.Quality]: 'Quality',
  [ProcessType.Packaging]: 'Packaging',
};

// (optionnel) options prêtes pour un <select>
export const PROCESS_TYPE_SELECT_OPTIONS = PROCESS_TYPE_OPTIONS.map(value => ({
  value,
  label: PROCESS_TYPE_LABEL[value],
}));
