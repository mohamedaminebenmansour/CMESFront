import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoutingUpdateComponent } from './routing-update.component';

describe('RoutingUpdateComponent', () => {
  let component: RoutingUpdateComponent;
  let fixture: ComponentFixture<RoutingUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutingUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoutingUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
