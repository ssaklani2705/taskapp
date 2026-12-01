import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewReimbursement } from './view-reimbursement';

describe('ViewReimbursement', () => {
  let component: ViewReimbursement;
  let fixture: ComponentFixture<ViewReimbursement>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewReimbursement],
    }).compileComponents();

    fixture = TestBed.createComponent(ViewReimbursement);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
