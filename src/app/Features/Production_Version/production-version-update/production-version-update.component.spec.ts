import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProductionVersionUpdateComponent } from './production-version-update.component';

describe('ProductionVersionUpdateComponent', () => {
  let component: ProductionVersionUpdateComponent;
  let fixture: ComponentFixture<ProductionVersionUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductionVersionUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProductionVersionUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
