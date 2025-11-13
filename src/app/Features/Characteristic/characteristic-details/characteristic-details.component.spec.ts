import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CharacteristicDetailsComponent } from './characteristic-details.component';

describe('CharacteristicDetailsComponent', () => {
  let component: CharacteristicDetailsComponent;
  let fixture: ComponentFixture<CharacteristicDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CharacteristicDetailsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CharacteristicDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
