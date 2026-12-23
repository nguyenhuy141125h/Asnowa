(() => {
    const setActiveState = (control, active) => {
        control.dataset.active = active ? "1" : "0";

        const badge = control.querySelector("[data-status-indicator]");
        const badgeLabel = control.querySelector("[data-status-label]");
        const button = control.querySelector("[data-status-button]");
        const icon = badge?.querySelector("i");
        const statusLabel = active ? control.dataset.activeLabel : control.dataset.inactiveLabel;
        const actionLabel = active ? control.dataset.deactivateLabel : control.dataset.activateLabel;

        badge?.classList.toggle("is-active", active);
        badge?.classList.toggle("is-inactive", !active);
        if (badgeLabel) badgeLabel.textContent = statusLabel;
        if (icon) icon.className = `fa-solid ${active ? control.dataset.activeIcon : control.dataset.inactiveIcon}`;
        if (button) {
            button.setAttribute("aria-label", `${statusLabel}. Nhấn để ${actionLabel.toLocaleLowerCase("vi-VN")}.`);
            button.title = actionLabel;
        }
    };

    document.addEventListener("submit", async (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement) || !form.matches("[data-ajax-status]")) return;

        event.preventDefault();
        const control = form.closest("[data-status-control]");
        const button = form.querySelector("[data-status-button]");
        const feedback = control?.querySelector("[data-status-feedback]");
        if (!control || !button || button.disabled) return;

        button.disabled = true;
        button.setAttribute("aria-busy", "true");
        control.classList.add("is-loading");
        if (feedback) feedback.textContent = "";

        try {
            const response = await fetch(form.action, {
                method: "PATCH",
                headers: {
                    Accept: "application/json",
                    "X-Requested-With": "XMLHttpRequest",
                    "X-CSRF-TOKEN": String(form.querySelector("input[name='_token']")?.value || ""),
                },
            });
            const data = await response.json();
            if (!response.ok || data.success !== true) throw new Error(data.message || "Không thể cập nhật trạng thái.");

            setActiveState(control, Boolean(data.active));
            if (feedback) feedback.textContent = data.message || "Đã cập nhật trạng thái.";
        } catch (error) {
            if (feedback) feedback.textContent = error.message || "Không thể cập nhật trạng thái. Vui lòng thử lại.";
            control.classList.add("has-error");
            window.setTimeout(() => control.classList.remove("has-error"), 3500);
        } finally {
            button.disabled = false;
            button.removeAttribute("aria-busy");
            control.classList.remove("is-loading");
        }
    });
})();
