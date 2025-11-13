import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProductionOrderUpdateComponent } from './production-order-update.component';

describe('ProductionOrderUpdateComponent', () => {
  let component: ProductionOrderUpdateComponent;
  let fixture: ComponentFixture<ProductionOrderUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductionOrderUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProductionOrderUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
