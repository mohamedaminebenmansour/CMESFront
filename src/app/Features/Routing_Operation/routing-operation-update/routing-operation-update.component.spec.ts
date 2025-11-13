import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoutingOperationUpdateComponent } from './routing-operation-update.component';

describe('RoutingOperationUpdateComponent', () => {
  let component: RoutingOperationUpdateComponent;
  let fixture: ComponentFixture<RoutingOperationUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutingOperationUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoutingOperationUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
