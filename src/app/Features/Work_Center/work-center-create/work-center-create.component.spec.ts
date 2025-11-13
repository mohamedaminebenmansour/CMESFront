import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkCenterCreateComponent } from './work-center-create.component';

describe('WorkCenterCreateComponent', () => {
  let component: WorkCenterCreateComponent;
  let fixture: ComponentFixture<WorkCenterCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkCenterCreateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkCenterCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
