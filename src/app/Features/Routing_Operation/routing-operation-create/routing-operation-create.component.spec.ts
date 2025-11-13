import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoutingOperationCreateComponent } from './routing-operation-create.component';

describe('RoutingOperationCreateComponent', () => {
  let component: RoutingOperationCreateComponent;
  let fixture: ComponentFixture<RoutingOperationCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutingOperationCreateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoutingOperationCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
