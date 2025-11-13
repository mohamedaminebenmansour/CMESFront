import { MaterialClassificationDto } from '../interfaces/material-classification.dto';

const toDate = (v?: string | null) => (v ? new Date(v) : null);

export class MaterialClassificationVM {
  constructor(
    public readonly id: number,
    public readonly code: string,
    
    // Clés étrangères
    public materialName: string,
    public classificationCode: string,
    
    // Validité
    public validFrom: Date,
    public validTo: Date | null,
    
    // Métier
    public isPrimary: boolean,
    
    // Audit
    public readonly createdAt: Date,
    public readonly createdBy: string,
    public updatedAt: Date,
    public updatedBy: string,
    
    // Détails supplémentaires
    public materialDescription: string | null = null,
    public materialProcessCode: string | null = null,
    public materialStatus: string | null = null,
    public materialType: string | null = null,
    public baseUnitOfMeasurement: string | null = null,
    
    public classificationDescription: string | null = null,
    public classType: string | null = null,
    public classTypeSapCode: string | null = null
  ) {}

  /* ---------- Mapping ---------- */

  static fromDto(d: MaterialClassificationDto): MaterialClassificationVM {
    return new MaterialClassificationVM(
      d.id,
      d.code,
      
      d.materialName,
      d.classificationCode,
      
      new Date(d.validFrom),
      toDate(d.validTo),
      
      d.isPrimary,
      
      new Date(d.createdDate),
      d.createdBy,
      new Date(d.lastModifiedDate),
      d.lastModifiedBy,
      
      d.materialDescription ?? null,
      d.materialProcessCode ?? null,
      d.materialStatus ?? null,
      d.materialType ?? null,
      d.baseUnitOfMeasurement ?? null,
      
      d.classificationDescription ?? null,
      d.classType ?? null,
      d.classTypeSapCode ?? null
    );
  }

  toDto(): MaterialClassificationDto {
    return {
      id: this.id,
      code: this.code,
      
      materialName: this.materialName,
      classificationCode: this.classificationCode,
      
      validFrom: this.validFrom.toISOString(),
      validTo: this.validTo?.toISOString() ?? null,
      
      isPrimary: this.isPrimary,
      
      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,
      
      materialDescription: this.materialDescription,
      materialProcessCode: this.materialProcessCode,
      materialStatus: this.materialStatus ?? undefined,
      materialType: this.materialType ?? undefined,
      baseUnitOfMeasurement: this.baseUnitOfMeasurement ?? undefined,
      
      classificationDescription: this.classificationDescription,
      classType: this.classType ?? undefined,
      classTypeSapCode: this.classTypeSapCode ?? undefined
    };
  }

  /* ---------- Helpers d'affichage ---------- */

  /** Fenêtre de validité formatée */
  get validityLabel(): string {
    const start = this.validFrom.toLocaleDateString();
    const end = this.validTo 
      ? this.validTo.toLocaleDateString() 
      : 'Open';
    return `${start} → ${end}`;
  }

  /** Statut primaire formaté */
  get primaryLabel(): string {
    return this.isPrimary ? 'Primary' : 'Secondary';
  }

  /** CSS class pour le statut primaire */
  get primaryClass(): string {
    return this.isPrimary ? 'primary' : 'secondary';
  }

  /** Vérifie si le lien est actif à une date donnée */
  isActiveAt(date: Date = new Date()): boolean {
    return date >= this.validFrom &&
           (!this.validTo || date <= this.validTo);
  }

  /** États pratiques */
  get isActive(): boolean { 
    return this.isActiveAt(); 
  }

  get isExpired(): boolean { 
    return this.validTo !== null && new Date() > this.validTo; 
  }

  get isFuture(): boolean { 
    return this.validFrom > new Date(); 
  }

  /** Labels composites */
  get keyLabel(): string {
    return `${this.materialName} ⇄ ${this.classificationCode} • ${this.primaryLabel}`;
  }

  get displayLabel(): string {
    return `${this.materialName} — ${this.classificationCode} (${this.primaryLabel})`;
  }

  get fullDescription(): string {
    return `${this.materialName} ⇄ ${this.classificationCode} • ${this.primaryLabel} • ${this.validityLabel}`;
  }

  /** Détails matériel formatés */
  get materialDetails(): string {
    const parts = [];
    if (this.materialType) parts.push(this.materialType);
    if (this.materialStatus) parts.push(this.materialStatus);
    if (this.baseUnitOfMeasurement) parts.push(this.baseUnitOfMeasurement);
    return parts.join(' • ') || 'No details';
  }

  /** Détails classification formatés */
  get classificationDetails(): string {
    const parts = [];
    if (this.classType) parts.push(this.classType);
    if (this.classTypeSapCode) parts.push(`SAP: ${this.classTypeSapCode}`);
    return parts.join(' • ') || 'No details';
  }

  /** Pour les tooltips/infobulles */
  get tooltipText(): string {
    return `Material: ${this.materialName}
Classification: ${this.classificationCode}
Primary: ${this.isPrimary ? 'Yes' : 'No'}
Validity: ${this.validityLabel}
Created: ${this.createdAt.toLocaleDateString()}`;
  }
}