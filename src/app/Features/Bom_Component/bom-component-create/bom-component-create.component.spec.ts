import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BomComponentCreateComponent } from './bom-component-create.component';

describe('BomComponentCreateComponent', () => {
  let component: BomComponentCreateComponent;
  let fixture: ComponentFixture<BomComponentCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BomComponentCreateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BomComponentCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
