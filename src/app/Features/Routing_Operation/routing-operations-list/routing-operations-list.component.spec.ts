import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoutingOperationsListComponent } from './routing-operations-list.component';

describe('RoutingOperationsListComponent', () => {
  let component: RoutingOperationsListComponent;
  let fixture: ComponentFixture<RoutingOperationsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutingOperationsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoutingOperationsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
