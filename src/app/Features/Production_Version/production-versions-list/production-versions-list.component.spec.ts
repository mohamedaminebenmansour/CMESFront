import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProductionVersionsListComponent } from './production-versions-list.component';

describe('ProductionVersionsListComponent', () => {
  let component: ProductionVersionsListComponent;
  let fixture: ComponentFixture<ProductionVersionsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductionVersionsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProductionVersionsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
