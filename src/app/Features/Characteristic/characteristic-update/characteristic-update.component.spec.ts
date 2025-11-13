import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CharacteristicUpdateComponent } from './characteristic-update.component';

describe('CharacteristicUpdateComponent', () => {
  let component: CharacteristicUpdateComponent;
  let fixture: ComponentFixture<CharacteristicUpdateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CharacteristicUpdateComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CharacteristicUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
