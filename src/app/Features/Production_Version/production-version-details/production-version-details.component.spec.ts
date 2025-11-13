import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProductionVersionDetailsComponent } from './production-version-details.component';

describe('ProductionVersionDetailsComponent', () => {
  let component: ProductionVersionDetailsComponent;
  let fixture: ComponentFixture<ProductionVersionDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductionVersionDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProductionVersionDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
