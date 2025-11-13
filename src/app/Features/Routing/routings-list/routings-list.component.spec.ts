import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoutingsListComponent } from './routings-list.component';

describe('RoutingsListComponent', () => {
  let component: RoutingsListComponent;
  let fixture: ComponentFixture<RoutingsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutingsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoutingsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
