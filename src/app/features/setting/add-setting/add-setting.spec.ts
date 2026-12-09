import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddSetting } from './add-setting';

describe('AddSetting', () => {
  let component: AddSetting;
  let fixture: ComponentFixture<AddSetting>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddSetting],
    }).compileComponents();

    fixture = TestBed.createComponent(AddSetting);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
