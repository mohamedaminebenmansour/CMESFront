import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaterialClassificationCreateComponent } from './material-classification-create.component';

describe('MaterialClassificationCreateComponent', () => {
  let component: MaterialClassificationCreateComponent;
  let fixture: ComponentFixture<MaterialClassificationCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaterialClassificationCreateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MaterialClassificationCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
