document.addEventListener("click", (event) => {
    const target = event.target;

    const homeNav = document.querySelector("#nav");
    const homeToggle = document.querySelector("#navToggle");
    if (
        homeNav?.classList.contains("open") &&
        !homeNav.contains(target) &&
        !homeToggle?.contains(target)
    ) {
        homeNav.classList.remove("open");
        homeToggle?.setAttribute("aria-expanded", "false");
    }

    document.querySelectorAll(".mobile-menu[open]").forEach((menu) => {
        if (!menu.contains(target)) menu.removeAttribute("open");
    });
});

document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    const homeNav = document.querySelector("#nav");
    const homeToggle = document.querySelector("#navToggle");
    homeNav?.classList.remove("open");
    homeToggle?.setAttribute("aria-expanded", "false");
    document.querySelectorAll(".mobile-menu[open]").forEach((menu) => {
        menu.removeAttribute("open");
    });
});

const loyaltyForm = document.querySelector("#loyalty-lookup-form");
if (loyaltyForm) {
    const phoneInput = loyaltyForm.querySelector("[name='phone']");
    const submitButton = loyaltyForm.querySelector("[type='submit']");
    const message = document.querySelector("#loyalty-lookup-message");
    const result = document.querySelector("#loyalty-lookup-result");

    loyaltyForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const digits = phoneInput.value.replace(/\D/g, "");
        const phone = digits.startsWith("84") && digits.length === 11
            ? `0${digits.slice(2)}`
            : digits;

        result.hidden = true;
        result.replaceChildren();
        message.classList.remove("is-error");

        if (!/^0\d{9,10}$/.test(phone)) {
            message.textContent = "Vui lòng nhập số điện thoại Việt Nam hợp lệ (10 hoặc 11 số).";
            message.classList.add("is-error");
            phoneInput.focus();
            return;
        }

        submitButton.disabled = true;
        message.textContent = "Đang tra cứu điểm của bạn…";

        try {
            const response = await fetch(loyaltyForm.action, {
                method: 'POST',
                headers: { 'Accept': 'application/json' },
                body: new FormData(loyaltyForm),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Không thể tra cứu điểm lúc này.');
            const pointsValue = Number(data.points);
            if (!Number.isSafeInteger(pointsValue) || pointsValue < 0) {
                throw new Error("invalid_points_value");
            }

            const label = document.createElement("span");
            label.textContent = "Số điểm hiện có";
            const points = document.createElement("strong");
            points.textContent = `${pointsValue.toLocaleString("vi-VN")} điểm`;
            result.append(label, points);
            result.hidden = false;
            message.textContent = "Điểm được cập nhật bởi nhân viên tại quán.";
        } catch (error) {
            message.textContent = error.message;
            message.classList.add('is-error');
        } finally {
            submitButton.disabled = false;
        }
    });
}

const productTrack = document.querySelector('#products');
const productScrollButtons = document.querySelectorAll('[data-products-scroll]');
if (productTrack && productScrollButtons.length) {
    const updateProductScrollButtons = () => {
        const maxScroll = productTrack.scrollWidth - productTrack.clientWidth;
        const atStart = productTrack.scrollLeft <= 2;
        const atEnd = productTrack.scrollLeft >= maxScroll - 2;

        productScrollButtons.forEach((button) => {
            const direction = Number(button.dataset.productsScroll);
            const disabled = direction < 0 ? atStart : atEnd;
            button.disabled = disabled;
            button.setAttribute('aria-disabled', String(disabled));
        });
    };

    productScrollButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const card = productTrack.querySelector('.product');
            if (!card) return;

            const trackStyle = window.getComputedStyle(productTrack);
            const gap = Number.parseFloat(trackStyle.columnGap || trackStyle.gap) || 0;
            const distance = card.getBoundingClientRect().width + gap;
            productTrack.scrollBy({
                left: Number(button.dataset.productsScroll) * distance,
                behavior: 'smooth',
            });
        });
    });

    productTrack.addEventListener('scroll', updateProductScrollButtons, { passive: true });
    window.addEventListener('resize', updateProductScrollButtons);
    updateProductScrollButtons();
}
