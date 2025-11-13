import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaterialClassificationUpdateComponent } from './material-classification-update.component';

describe('MaterialClassificationUpdateComponent', () => {
  let component: MaterialClassificationUpdateComponent;
  let fixture: ComponentFixture<MaterialClassificationUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaterialClassificationUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MaterialClassificationUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
