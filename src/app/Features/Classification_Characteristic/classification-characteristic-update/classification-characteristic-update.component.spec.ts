import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ClassificationCharacteristicUpdateComponent } from './classification-characteristic-update.component';

describe('ClassificationCharacteristicUpdateComponent', () => {
  let component: ClassificationCharacteristicUpdateComponent;
  let fixture: ComponentFixture<ClassificationCharacteristicUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClassificationCharacteristicUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ClassificationCharacteristicUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
