import {
  Usage, USAGE_LABEL,
  RoutingStatus, ROUTING_STATUS_LABEL,
  UnitOfMeasure, UOM_LABEL,
} from '../../enum';

export class RoutingVM {
  id!: number;
  code!: string;
  description?: string | null;

  materialName!: string;
  plantCode!: string;

  /** enums in the VM too */
  usage!: Usage;
  status!: RoutingStatus;

  fromLotSize!: number;
  toLotSize!: number;
  isMainRouting!: boolean;

  /** enum for unit */
  unit!: UnitOfMeasure;

  validFrom!: Date;
  validTo?: Date | null;

  createdAt!: Date;
  createdBy!: string;
  updatedAt!: Date;
  updatedBy!: string;

  operationCount!: number;

  get variantLabel() { return this.isMainRouting ? 'Main' : 'Alternative'; }
  get usageLabel() { return USAGE_LABEL[this.usage]; }
  get statusLabel() { return ROUTING_STATUS_LABEL[this.status]; }
  get unitLabel() { return UOM_LABEL[this.unit]; }

  static fromDto(d: import('../interfaces/routing.dto').RoutingDto): RoutingVM {
    const vm = new RoutingVM();
    vm.id = d.id;
    vm.code = d.code;
    vm.description = d.description ?? null;

    vm.materialName = d.materialName;
    vm.plantCode = d.plantCode;

    // API returns string values matching the enum literals → direct assign is fine
    vm.usage = d.usage as Usage;
    vm.status = d.status as RoutingStatus;

    vm.fromLotSize = d.fromLotSize;
    vm.toLotSize = d.toLotSize;
    vm.isMainRouting = d.isMainRouting;

    vm.unit = d.unit as UnitOfMeasure;

    vm.validFrom = new Date(d.validFromUtc);
    vm.validTo = d.validToUtc ? new Date(d.validToUtc) : null;

    vm.createdAt = new Date(d.createdDate);
    vm.createdBy = d.createdBy;
    vm.updatedAt = new Date(d.lastModifiedDate);
    vm.updatedBy = d.lastModifiedBy;

    vm.operationCount = d.operationCount;
    return vm;
  }

  toDto(): import('../interfaces/routing.dto').RoutingDto {
    return {
      id: this.id,
      code: this.code,
      description: this.description ?? null,

      materialName: this.materialName,
      plantCode: this.plantCode,

      // enums serialize as their string literal
      usage: this.usage,
      status: this.status,

      fromLotSize: this.fromLotSize,
      toLotSize: this.toLotSize,
      isMainRouting: this.isMainRouting,

      unit: this.unit,

      validFromUtc: this.validFrom.toISOString(),
      validToUtc: this.validTo ? this.validTo.toISOString() : null,

      createdDate: this.createdAt.toISOString(),
      createdBy: this.createdBy,
      lastModifiedDate: this.updatedAt.toISOString(),
      lastModifiedBy: this.updatedBy,

      operationCount: this.operationCount,
    };
  }
}
