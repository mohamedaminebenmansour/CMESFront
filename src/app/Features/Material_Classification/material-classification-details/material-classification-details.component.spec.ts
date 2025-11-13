import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaterialClassificationDetailsComponent } from './material-classification-details.component';

describe('MaterialClassificationDetailsComponent', () => {
  let component: MaterialClassificationDetailsComponent;
  let fixture: ComponentFixture<MaterialClassificationDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaterialClassificationDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MaterialClassificationDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
