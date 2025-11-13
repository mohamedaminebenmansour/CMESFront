import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BomComponentDetailsComponent } from './bom-component-details.component';

describe('BomComponentDetailsComponent', () => {
  let component: BomComponentDetailsComponent;
  let fixture: ComponentFixture<BomComponentDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BomComponentDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BomComponentDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
