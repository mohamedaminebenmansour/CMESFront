import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ClassificationCharacteristicCreateComponent } from './classification-characteristic-create.component';

describe('ClassificationCharacteristicCreateComponent', () => {
  let component: ClassificationCharacteristicCreateComponent;
  let fixture: ComponentFixture<ClassificationCharacteristicCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClassificationCharacteristicCreateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ClassificationCharacteristicCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
