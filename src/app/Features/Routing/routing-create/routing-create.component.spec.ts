import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoutingCreateComponent } from './routing-create.component';

describe('RoutingCreateComponent', () => {
  let component: RoutingCreateComponent;
  let fixture: ComponentFixture<RoutingCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutingCreateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoutingCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
