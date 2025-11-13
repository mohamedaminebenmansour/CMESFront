import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProductionVersionCreateComponent } from './production-version-create.component';

describe('ProductionVersionCreateComponent', () => {
  let component: ProductionVersionCreateComponent;
  let fixture: ComponentFixture<ProductionVersionCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductionVersionCreateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProductionVersionCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
