import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoutingOperationDetailsComponent } from './routing-operation-details.component';

describe('RoutingOperationDetailsComponent', () => {
  let component: RoutingOperationDetailsComponent;
  let fixture: ComponentFixture<RoutingOperationDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutingOperationDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoutingOperationDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
