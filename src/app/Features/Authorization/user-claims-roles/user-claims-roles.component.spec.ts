import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserClaimsRolesComponent } from './user-claims-roles.component';

describe('UserClaimsRolesComponent', () => {
  let component: UserClaimsRolesComponent;
  let fixture: ComponentFixture<UserClaimsRolesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserClaimsRolesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UserClaimsRolesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
