import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BomComponentsListComponent } from './bom-components-list.component';

describe('BomComponentsListComponent', () => {
  let component: BomComponentsListComponent;
  let fixture: ComponentFixture<BomComponentsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BomComponentsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BomComponentsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
