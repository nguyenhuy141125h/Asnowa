(() => {
    const form = document.querySelector('#employee-login');

    if (!form) return;

    const message = document.querySelector('#login-message');
    const password = document.querySelector('#employee-password');
    const reveal = document.querySelector('.reveal');
    const submit = form.querySelector('button[type="submit"]');
    const submitLabel = submit.querySelector('[data-submit-label]');

    reveal.addEventListener('click', () => {
        const visible = password.type === 'password';
        password.type = visible ? 'text' : 'password';
        reveal.setAttribute('aria-pressed', String(visible));
        reveal.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        const icon = reveal.querySelector('i');
        icon.classList.toggle('fa-eye', !visible);
        icon.classList.toggle('fa-eye-slash', visible);
    });

    form.addEventListener('submit', (event) => {
        if (!form.reportValidity() || submit.disabled) {
            event.preventDefault();
            return;
        }

        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
        submitLabel.textContent = 'Đang đăng nhập…';
    });

    document.querySelector('#forgot-password').addEventListener('click', () => {
        message.textContent = 'Vui lòng liên hệ quản lý cửa hàng để được cấp lại mật khẩu.';
        message.hidden = false;
        message.classList.add('show');
    });

    window.addEventListener('pageshow', () => {
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
        submitLabel.textContent = 'Đăng nhập';
    });
})();
