import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkCenterUpdateComponent } from './work-center-update.component';

describe('WorkCenterUpdateComponent', () => {
  let component: WorkCenterUpdateComponent;
  let fixture: ComponentFixture<WorkCenterUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkCenterUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkCenterUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
