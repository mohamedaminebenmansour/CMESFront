import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ClassificationCharacteristicsListComponent } from './classification-characteristics-list.component';

describe('ClassificationCharacteristicsListComponent', () => {
  let component: ClassificationCharacteristicsListComponent;
  let fixture: ComponentFixture<ClassificationCharacteristicsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClassificationCharacteristicsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ClassificationCharacteristicsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
