import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReimbursementIndex } from './reimbursement-index';

describe('ReimbursementIndex', () => {
  let component: ReimbursementIndex;
  let fixture: ComponentFixture<ReimbursementIndex>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReimbursementIndex],
    }).compileComponents();

    fixture = TestBed.createComponent(ReimbursementIndex);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
