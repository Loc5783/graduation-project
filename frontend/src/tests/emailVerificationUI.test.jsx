import { describe, it, expect, vi, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';

const { register, verifyEmailService } = vi.hoisted(() => ({ register: vi.fn(), verifyEmailService: vi.fn() }));
vi.mock('../context/AuthContext.jsx', () => ({
  useAuthContext: () => ({ register }),
  calculatePasswordStrength: () => 1
}));
vi.mock('../context/LanguageContext.jsx', () => ({
  useLanguage: () => ({ t: (key) => key }),
  getErrorMessage: (notice) => notice.message || notice.code
}));
vi.mock('../services/authService.js', () => ({ verifyEmailService, resendVerificationService: vi.fn() }));

import Register from '../pages/Register.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root;
let host;

function setInputValue(input, value) {
  const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  nativeSetter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

afterEach(async () => {
  if (root) await act(async () => root.unmount());
  host?.remove();
  vi.clearAllMocks();
});

describe('Registration email verification screen', () => {
  it('shows the code form for an existing pending registration and verifies it', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    verifyEmailService.mockResolvedValue({ success: true });
    await act(async () => root.render(
      <MemoryRouter initialEntries={[{ pathname: '/register', state: { verificationEmail: 'user@example.com' } }]}>
        <Register />
      </MemoryRouter>
    ));
    expect(host.textContent).toContain('user@example.com');
    const code = host.querySelector('#verification-code');
    await act(async () => Simulate.change(code, { target: { value: '123456' } }));
    await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(verifyEmailService).toHaveBeenCalledWith({ email: 'user@example.com', code: '123456' });
    expect(host.textContent).toContain('register_success_title');
  });

  it('Trang /register ban đầu không có text/nút "Tôi đã có mã xác minh" và không có ô email thứ hai', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => root.render(
      <MemoryRouter initialEntries={['/register']}>
        <Register />
      </MemoryRouter>
    ));

    // Không có text hay key verify_email_existing
    expect(host.textContent).not.toContain('verify_email_existing');
    expect(host.textContent).not.toContain('Tôi đã có mã xác minh');
    expect(host.textContent).not.toContain('I already have a code');

    // Chỉ có đúng 1 ô nhập email trên form đăng ký (#email)
    const emailInputs = host.querySelectorAll('input[type="email"]');
    expect(emailInputs.length).toBe(1);
    expect(emailInputs[0].id).toBe('email');

    // Không ở màn OTP
    expect(host.querySelector('#verification-code')).toBeNull();
  });

  it('Submit dữ liệu hợp lệ và response verificationRequired=true mới hiển thị màn OTP', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    register.mockResolvedValueOnce({
      success: true,
      data: { verificationRequired: true }
    });

    await act(async () => root.render(
      <MemoryRouter initialEntries={['/register']}>
        <Register />
      </MemoryRouter>
    ));

    const nameInput = host.querySelector('#fullName');
    const emailInput = host.querySelector('#email');
    const passInput = host.querySelector('#password');
    const confirmInput = host.querySelector('#confirmPassword');

    await act(async () => {
      setInputValue(nameInput, 'Nguyễn Văn A');
      setInputValue(emailInput, 'nguyenvana@example.com');
      setInputValue(passInput, 'StrongPass123@');
      setInputValue(confirmInput, 'StrongPass123@');
    });

    await act(async () => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // Chuyển sang màn OTP
    const codeInput = host.querySelector('#verification-code');
    expect(codeInput).not.toBeNull();
    // Email vừa đăng ký hiển thị dạng chỉ đọc
    expect(host.textContent).toContain('nguyenvana@example.com');
  });

  it('Response lỗi không chuyển màn, giữ nguyên form đăng ký', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    register.mockResolvedValueOnce({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Mật khẩu không đạt độ dài yêu cầu.'
    });

    await act(async () => root.render(
      <MemoryRouter initialEntries={['/register']}>
        <Register />
      </MemoryRouter>
    ));

    const nameInput = host.querySelector('#fullName');
    const emailInput = host.querySelector('#email');
    const passInput = host.querySelector('#password');
    const confirmInput = host.querySelector('#confirmPassword');

    await act(async () => {
      setInputValue(nameInput, 'Nguyễn Văn B');
      setInputValue(emailInput, 'nguyenvanb@example.com');
      setInputValue(passInput, 'StrongPass123@');
      setInputValue(confirmInput, 'StrongPass123@');
    });

    await act(async () => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // Không chuyển sang màn OTP
    expect(host.querySelector('#verification-code')).toBeNull();
    // Form đăng ký vẫn còn
    expect(host.querySelector('#fullName')).not.toBeNull();
    expect(host.querySelector('#email')).not.toBeNull();
  });

  it('Email đã tồn tại hiển thị lỗi DUPLICATE_KEY và không mở màn OTP', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    register.mockResolvedValueOnce({
      success: false,
      status: 409,
      code: 'DUPLICATE_KEY',
      message: 'Email đã được đăng ký.'
    });

    await act(async () => root.render(
      <MemoryRouter initialEntries={['/register']}>
        <Register />
      </MemoryRouter>
    ));

    const nameInput = host.querySelector('#fullName');
    const emailInput = host.querySelector('#email');
    const passInput = host.querySelector('#password');
    const confirmInput = host.querySelector('#confirmPassword');

    await act(async () => {
      setInputValue(nameInput, 'Nguyễn Văn C');
      setInputValue(emailInput, 'existing@example.com');
      setInputValue(passInput, 'StrongPass123@');
      setInputValue(confirmInput, 'StrongPass123@');
    });

    await act(async () => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // Không mở màn OTP
    expect(host.querySelector('#verification-code')).toBeNull();
    // Hiển thị lỗi trùng email
    expect(host.textContent).toContain('DUPLICATE_KEY');
    // Form vẫn giữ nguyên
    expect(host.querySelector('#email')).not.toBeNull();
  });

  it('Quay lại khỏi OTP hủy trạng thái nhập mã và quay về form đăng ký', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    // Mở màn OTP
    await act(async () => root.render(
      <MemoryRouter initialEntries={[{ pathname: '/register', state: { verificationEmail: 'user@example.com' } }]}>
        <Register />
      </MemoryRouter>
    ));

    expect(host.querySelector('#verification-code')).not.toBeNull();

    // Bấm nút Quay lại / Hủy (btn_cancel)
    const cancelBtn = Array.from(host.querySelectorAll('button')).find(b => b.textContent.includes('btn_cancel'));
    expect(cancelBtn).not.toBeNull();

    await act(async () => {
      cancelBtn.click();
    });

    // Màn OTP bị đóng
    expect(host.querySelector('#verification-code')).toBeNull();
    // Quay về form đăng ký ban đầu
    expect(host.querySelector('#fullName')).not.toBeNull();
    expect(host.querySelector('#email')).not.toBeNull();
    // Không tự động xác minh
    expect(verifyEmailService).not.toHaveBeenCalled();
  });
});
