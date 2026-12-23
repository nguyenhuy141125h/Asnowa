(() => {
    const rootSelector = '#contact-inbox-root';
    let activeRequest = null;

    const replaceInbox = async (url, options = {}) => {
        const currentRoot = document.querySelector(rootSelector);
        if (!currentRoot) return;

        activeRequest?.abort();
        const requestController = new AbortController();
        activeRequest = requestController;
        currentRoot.classList.add('is-loading');

        try {
            const response = await fetch(url, {
                ...options,
                signal: requestController.signal,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    'Accept': 'text/html',
                    ...(options.headers || {}),
                },
                credentials: 'same-origin',
            });

            if (!response.ok) throw new Error(`Không thể tải liên hệ (mã ${response.status}).`);
            const html = await response.text();
            const nextDocument = new DOMParser().parseFromString(html, 'text/html');
            const nextRoot = nextDocument.querySelector(rootSelector);

            if (!nextRoot) {
                window.location.assign(response.url || url);
                return;
            }

            currentRoot.replaceWith(nextRoot);
            if (options.pushState) window.history.pushState({}, '', response.url || url);
        } catch (error) {
            if (error.name === 'AbortError') return;
            if (options.fallbackForm) {
                options.fallbackForm.removeAttribute('data-contact-read');
                HTMLFormElement.prototype.submit.call(options.fallbackForm);
                return;
            }
            window.location.assign(url);
        } finally {
            if (activeRequest === requestController) activeRequest = null;
        }
    };

    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;

        if (form.matches('[data-contact-filter]')) {
            event.preventDefault();
            const query = new URLSearchParams(new FormData(form));
            const url = `${form.action}?${query.toString()}`;
            replaceInbox(url, { pushState: true });
        }

        if (form.matches('[data-contact-read]')) {
            event.preventDefault();
            replaceInbox(form.action, {
                method: 'POST',
                body: new FormData(form),
                fallbackForm: form,
            });
        }
    });

    document.addEventListener('click', (event) => {
        const link = event.target.closest(`${rootSelector} .contact-admin-pagination a`);
        if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        event.preventDefault();
        replaceInbox(link.href, { pushState: true });
    });

    window.addEventListener('popstate', () => {
        if (document.querySelector(rootSelector)) replaceInbox(window.location.href);
    });
})();
