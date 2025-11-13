import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BomComponentUpdateComponent } from './bom-component-update.component';

describe('BomComponentUpdateComponent', () => {
  let component: BomComponentUpdateComponent;
  let fixture: ComponentFixture<BomComponentUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BomComponentUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BomComponentUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
