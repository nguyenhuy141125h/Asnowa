(() => {
    const activeRequests = new Map();

    const findResults = (form) =>
        form.closest("[data-ajax-results]") ||
        document.querySelector("[data-ajax-results]");

    const loadResults = async (
        url,
        results,
        { replaceHistory = false } = {},
    ) => {
        if (!results) return;
        const requestKey =
            results.dataset.ajaxGroup ||
            results.dataset.ajaxResults ||
            "default";
        activeRequests.get(requestKey)?.abort();
        const controller = new AbortController();
        activeRequests.set(requestKey, controller);
        results.setAttribute("aria-busy", "true");
        results.classList.add("is-loading");

        try {
            const response = await fetch(url, {
                signal: controller.signal,
                headers: {
                    Accept: "application/json, text/html",
                    "X-Requested-With": "XMLHttpRequest",
                },
            });
            const contentType = response.headers.get("content-type") || "";
            let documentFragment;
            let fragmentHtml = null;
            if (contentType.includes("application/json")) {
                const data = await response.json();
                if (!response.ok || !data.html)
                    throw new Error(
                        data.message || "Không thể tải danh sách lúc này.",
                    );
                fragmentHtml = data.html;
            } else {
                const page = await response.text();
                if (!response.ok)
                    throw new Error("Không thể tải danh sách lúc này.");
                documentFragment = new DOMParser().parseFromString(
                    page,
                    "text/html",
                );
            }

            const activeElement = document.activeElement;
            const activeSearch = activeElement?.matches(
                'form[data-ajax-search] input[type="search"]',
            )
                ? {
                      formId: activeElement.form?.id,
                      name: activeElement.name,
                      value: activeElement.value,
                      selectionStart: activeElement.selectionStart,
                      selectionEnd: activeElement.selectionEnd,
                      selectionDirection: activeElement.selectionDirection,
                  }
                : null;

            if (fragmentHtml !== null) {
                results.innerHTML = fragmentHtml;
            } else {
                const group = results.dataset.ajaxGroup;
                const key = results.dataset.ajaxResults;
                const selector = key
                    ? `[data-ajax-results="${CSS.escape(key)}"]`
                    : "[data-ajax-results]";
                const currentTargets = group
                    ? [
                          ...document.querySelectorAll(
                              `[data-ajax-group="${CSS.escape(group)}"]`,
                          ),
                      ]
                    : [results];
                for (const target of currentTargets) {
                    const source = documentFragment.querySelector(
                        target.dataset.ajaxResults
                            ? `[data-ajax-results="${CSS.escape(target.dataset.ajaxResults)}"]`
                            : selector,
                    );
                    if (!source)
                        throw new Error(
                            "Không tìm thấy phần danh sách cần cập nhật.",
                        );
                    target.innerHTML = source.innerHTML;
                }
            }

            if (activeSearch) {
                const form = activeSearch.formId
                    ? document.getElementById(activeSearch.formId)
                    : results.querySelector("form[data-ajax-search]");
                const input = form?.querySelector(
                    `input[type="search"][name="${CSS.escape(activeSearch.name)}"]`,
                );
                if (input) {
                    input.value = activeSearch.value;
                    input.focus({ preventScroll: true });
                    if (activeSearch.selectionStart !== null) {
                        input.setSelectionRange(
                            activeSearch.selectionStart,
                            activeSearch.selectionEnd,
                            activeSearch.selectionDirection,
                        );
                    }
                }
            }
            history[replaceHistory ? "replaceState" : "pushState"]({}, "", url);
        } catch (error) {
            if (error.name === "AbortError") return;
            let message = results.querySelector("[data-ajax-error]");
            if (!message) {
                message = document.createElement("p");
                message.dataset.ajaxError = "";
                message.className = "notice notice-error";
                results.prepend(message);
            }
            message.textContent = error.message;
        } finally {
            if (activeRequests.get(requestKey) === controller) {
                activeRequests.delete(requestKey);
                results.classList.remove("is-loading");
                results.removeAttribute("aria-busy");
            }
        }
    };

    const submitFilter = (form, replaceHistory = false, submitter = null) => {
        const results = findResults(form);
        const url = new URL(
            form.getAttribute("action") || window.location.href,
            window.location.href,
        );
        const formData = new FormData(form);
        if (submitter?.name) formData.set(submitter.name, submitter.value);
        new URLSearchParams(formData).forEach((value, key) => {
            if (value !== "") url.searchParams.set(key, value);
            else url.searchParams.delete(key);
        });
        url.searchParams.delete("page");
        loadResults(url, results, { replaceHistory });
    };

    document.addEventListener("submit", (event) => {
        const form = event.target.closest("form[data-ajax-filter]");
        if (!form) return;
        event.preventDefault();
        submitFilter(form, false, event.submitter);
    });

    let searchTimer;
    document.addEventListener("input", (event) => {
        const input = event.target.closest(
            'form[data-ajax-search] input[type="search"]',
        );
        if (!input) return;
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(
            () => submitFilter(input.form, true),
            400,
        );
    });

    document.addEventListener("change", (event) => {
        const form = event.target.closest("form[data-ajax-change]");
        if (form) submitFilter(form);
    });

    document.addEventListener("click", (event) => {
        const link = event.target.closest(
            "a[data-ajax-filter-link], [data-ajax-results] .activity-pagination-links a, [data-ajax-results] .admin-pagination-controls a, [data-ajax-results] .pagination a",
        );
        if (!link || link.origin !== window.location.origin) return;
        event.preventDefault();
        const results =
            link.closest("[data-ajax-results]") ||
            document.querySelector("[data-ajax-results]");
        loadResults(link.href, results);
    });

    window.addEventListener("popstate", () => {
        const results = document.querySelector("[data-ajax-results]");
        if (!results) return;
        const url = new URL(window.location.href);
        document.querySelectorAll("form[data-ajax-filter]").forEach((form) => {
            Array.from(form.elements).forEach((field) => {
                if (!field.name) return;
                if (url.searchParams.has(field.name))
                    field.value = url.searchParams.get(field.name);
                else if (field.type === "search") field.value = "";
                else if (field.tagName === "SELECT") field.selectedIndex = 0;
            });
        });
        loadResults(url, results, { replaceHistory: true });
    });
})();
