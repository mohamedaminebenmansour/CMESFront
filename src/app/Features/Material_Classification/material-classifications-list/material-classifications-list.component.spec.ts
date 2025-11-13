import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaterialClassificationsListComponent } from './material-classifications-list.component';

describe('MaterialClassificationsListComponent', () => {
  let component: MaterialClassificationsListComponent;
  let fixture: ComponentFixture<MaterialClassificationsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaterialClassificationsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MaterialClassificationsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
