import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../core/services/auth';
import { LoginService } from '../../../service/login.service';
import { TabSyncService } from '../../../service/tab-sync.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatCheckboxModule, MatProgressSpinnerModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly tabSync = inject(TabSyncService);
  loading = false;
  errorMessage = '';
  hidePassword = true;
  // captchaText = '';
  // captchaError = false;
  captchaImage = ''; // base64 image shown to the user
  captchaId = ''; // id sent back to the server on login
  captchaError = false;
  loginForm = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
    captcha: ['', Validators.required],
    rememberMe: [false],
  });

  constructor(private loginService: LoginService) {
    this.loadCaptcha();
  }

  loadCaptcha() {
    this.loginForm.get('captcha')?.reset('');
    this.captchaImage = '';
    this.captchaId = '';
    this.authService.getCaptcha().subscribe({
      next: (res: { success: boolean; message: string; data: { captchaId: string; image: string } }) => {
        if (res.success) {
          this.captchaId = res.data.captchaId;
          this.captchaImage = res.data.image;
        }
      },
      error: (err: any) => {
        console.error('Error loading captcha:', err);
      },
    });
  }

  // validateCaptcha(): boolean {
  //   const enteredCaptcha = this.loginForm.controls.captcha.value.trim().toUpperCase();
  //   if (!enteredCaptcha) {
  //     this.captchaError = true;
  //     return false;
  //   }
  //   if (enteredCaptcha !== this.captchaText) {
  //     this.captchaError = true;
  //     return false;
  //   }
  //   this.captchaError = false;

  //   return true;
  // }

  onCaptchaInput(): void {
    this.captchaError = false;
  }
  onLogin(): void {
    this.errorMessage = '';
    this.captchaError = false;
    // Validate form
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    // Validate CAPTCHA
    // if (!this.validateCaptcha()) {
    //   this.loginForm.controls.captcha.setValue('');
    //   return;
    // }
    this.loading = true;
    const loginType = 'other'; // manager / other
    const loginPayload = {
      logintype: loginType,
      username: this.loginForm.controls.username.value?.trim().toLowerCase(),
      password: this.loginForm.controls.password.value?.trim(),
      captcha: this.loginForm.controls.captcha.value?.trim().toUpperCase(),
      // captchaAns: this.captchaText,
      captchaId: this.captchaId,
    };

    this.authService.login(loginPayload).subscribe({
      next: (res: any) => {
        this.loading = false;
        if (res.success) {
          sessionStorage.setItem('authToken', res.data.token);
          sessionStorage.setItem('username', res.data.username);
          sessionStorage.setItem('userId', res.data.userId);
          sessionStorage.setItem('designationId', res.data.designationId);
          sessionStorage.setItem('sessionId', res.data.sessionId);
          sessionStorage.setItem('isAdmin', res.data.isAdmin);
          sessionStorage.setItem('modules', JSON.stringify(res.data.modules));
          sessionStorage.setItem('designationName', res.data.designationName);
          sessionStorage.setItem('loginType', loginType);
          sessionStorage.setItem('isHod', res.data.isHod);
          sessionStorage.setItem('emailId', res.data.emailId);
          sessionStorage.setItem('subordinates', JSON.stringify(res.data.subordinates || { loginType: 4, dids: [], tlids: [], eids: [] }));
          sessionStorage.setItem('serviceId', String(res.data.serviceId ?? 0));

          // sessionStorage.setItem('userId', String(res.data.userId));
          // sessionStorage.setItem('designationId', String(res.data.designationId));
          sessionStorage.setItem('serviceId', String(res.data.serviceId));
          sessionStorage.setItem('sessionId', String(res.data.sessionId));
          sessionStorage.setItem('departmentName', res.data.designationName);

          // Store subordinate details
          // const subordinates = res.data.subordinates || {
          //   loginType: 4,
          //   dids: [],
          //   tlids: [],
          //   eids: []
          // };

          // sessionStorage.setItem(
          //   'subordinates',
          //   JSON.stringify(subordinates)
          // );

          // // Store loginType from subordinate response
          // sessionStorage.setItem(
          //   'loginType',
          //   String(subordinates.loginType ?? 4)
          // );
          sessionStorage.setItem('categoryIds', JSON.stringify(res.data.categoryIds || []));

          this.tabSync.announceLogin(res.data.userId);

          sessionStorage.removeItem('selectedModuleDetail');
          // Generate new CAPTCHA
          // this.loadCaptcha();
          this.router
            .navigate(['/employee-dashboard'])
            .then((result) => {
              console.log('Navigation result:', result);
            })
            .catch((error) => {
              console.error('Navigation error:', error);
            });
        } else {
          this.errorMessage = res.message || 'Invalid login credentials';
          this.loadCaptcha();
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('LOGIN ERROR:', error);
        this.errorMessage = error?.error?.message || 'Invalid username or password. Please try again.';
        this.loadCaptcha();
      },
    });
  }

  togglePassword(): void {
    this.hidePassword = !this.hidePassword;
  }
  isProcessingForgotPassword: boolean = false;
  onForgotPassword() {
    const email = this.loginForm.value.username?.trim();
    if (!email) {
      this.errorMessage = 'Please enter Email Id.';
      return;
    }
    this.isProcessingForgotPassword = true;
    this.loginService.forgotPasswordMail(email, 'otherlogin').subscribe({
      next: (res: any) => {
        alert(res.message || 'Password reset email sent.');
        this.isProcessingForgotPassword = false;
      },
      error: (err) => {
        alert(err.error?.message || 'Error occurred.');
        this.isProcessingForgotPassword = false;
      },
    });
  }
  signUp(): void {
    console.log('Create account clicked');
  }
}
