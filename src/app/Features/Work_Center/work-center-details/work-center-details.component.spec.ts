import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkCenterDetailsComponent } from './work-center-details.component';

describe('WorkCenterDetailsComponent', () => {
  let component: WorkCenterDetailsComponent;
  let fixture: ComponentFixture<WorkCenterDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkCenterDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkCenterDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
