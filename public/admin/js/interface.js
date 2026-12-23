(() => {
    document.querySelectorAll('[data-header-toast]').forEach((toast) => {
        const dismiss = () => toast.classList.remove('visible');
        toast.querySelector('[data-toast-close]')?.addEventListener('click', dismiss);
        window.setTimeout(dismiss, 5000);
    });

    // Prototype forms stay in the browser until their server handlers are added.
    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement) || form.matches('[data-server-form]')) return;
        if (form.getAttribute('method')?.toLowerCase() === 'dialog') return;
        event.preventDefault();
    });
})();

(() => {
    const toggle = document.querySelector('[data-sidebar-toggle]');
    const sidebar = document.querySelector('#admin-sidebar');
    const overlay = document.querySelector('[data-sidebar-overlay]');
    const drawerClose = sidebar?.querySelector('[data-sidebar-close]');
    const mobileViewport = window.matchMedia('(max-width: 850px)');

    if (!toggle || !sidebar || !overlay) return;

    const setMenuOpen = (isOpen) => {
        document.body.classList.toggle('sidebar-open', isOpen);
        const isMobile = mobileViewport.matches;
        sidebar.inert = isMobile && !isOpen;
        sidebar.setAttribute('aria-hidden', String(isMobile && !isOpen));
        toggle.setAttribute('aria-expanded', String(isOpen));
        toggle.setAttribute(
            'aria-label',
            isOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng',
        );
        toggle.title = isOpen ? 'Đóng menu' : 'Mở menu';
        toggle.innerHTML = `<i class="fa-solid ${isOpen ? 'fa-xmark' : 'fa-bars'}" aria-hidden="true"></i>`;
        overlay.hidden = !isOpen;
    };

    setMenuOpen(false);

    toggle.addEventListener('click', () => {
        const isOpening = toggle.getAttribute('aria-expanded') !== 'true';
        setMenuOpen(isOpening);
        if (isOpening) drawerClose?.focus();
    });

    overlay.addEventListener('click', () => {
        setMenuOpen(false);
        toggle.focus();
    });
    drawerClose?.addEventListener('click', () => {
        setMenuOpen(false);
        toggle.focus();
    });

    sidebar.querySelectorAll('.nav-link').forEach((link) => {
        link.addEventListener('click', () => {
            if (mobileViewport.matches) setMenuOpen(false);
        });
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && document.body.classList.contains('sidebar-open')) {
            setMenuOpen(false);
            toggle.focus();
        }
    });

    mobileViewport.addEventListener('change', (event) => {
        setMenuOpen(false);
    });
})();
