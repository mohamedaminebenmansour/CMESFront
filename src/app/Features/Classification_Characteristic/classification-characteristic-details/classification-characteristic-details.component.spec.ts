import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ClassificationCharacteristicDetailsComponent } from './classification-characteristic-details.component';

describe('ClassificationCharacteristicDetailsComponent', () => {
  let component: ClassificationCharacteristicDetailsComponent;
  let fixture: ComponentFixture<ClassificationCharacteristicDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClassificationCharacteristicDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ClassificationCharacteristicDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
