(() => {
    const dialog = document.querySelector("#pos-momo-dialog");
    if (!dialog) return;
    const posScreen = document.querySelector(".pos-screen");
    const inlineHost = document.querySelector("[data-pos-momo-inline]");
    inlineHost?.append(dialog);
    dialog.show();

    const statusLabel = dialog.querySelector("[data-momo-status]");
    const countdown = dialog.querySelector("[data-momo-countdown]");
    const countdownValue = countdown?.querySelector("strong");
    let statusUrl = dialog.dataset.statusUrl;
    let expiresAt = Number(dialog.dataset.expiresAt || 0) * 1000;
    let serverTimeOffset = Number(dialog.dataset.serverNow || 0) * 1000 - Date.now();
    const qrBox = dialog.querySelector("[data-momo-qr]");
    const retryButton = dialog.querySelector("[data-momo-retry]");
    let retryUrl = dialog.dataset.retryUrl;
    const switchCashButton = dialog.querySelector("[data-momo-switch-cash]");
    let switchCashUrl = dialog.dataset.switchCashUrl;
    const switchCashConfirmDialog = document.querySelector("#pos-momo-switch-dialog");
    const successPanel = dialog.querySelector("[data-momo-success]");
    const orderLink = dialog.querySelector("[data-momo-order-link]");
    let paymentComplete = false;
    let paymentExpired = false;
    let retryInProgress = false;

    const renderQr = (payload) => {
        if (!qrBox) return;
        qrBox.replaceChildren();
        qrBox.classList.remove("pos-momo-qr-empty");
        if (payload && window.QRCode) {
            new window.QRCode(qrBox, {
                text: payload,
                width: 216,
                height: 216,
                colorDark: "#173e2a",
                colorLight: "#ffffff",
                correctLevel: window.QRCode.CorrectLevel.M,
            });
        } else {
            qrBox.classList.add("pos-momo-qr-empty");
            qrBox.textContent = "Không tạo được mã QR. Hãy mở trang thanh toán bên dưới.";
        }
    };

    const updateCountdown = () => {
        if (!countdown || !countdownValue || !expiresAt) return;

        const secondsLeft = Math.max(0, Math.ceil((expiresAt - Date.now() - serverTimeOffset) / 1000));
        const days = Math.floor(secondsLeft / 86400);
        const hours = Math.floor((secondsLeft % 86400) / 3600);
        const minutes = Math.floor((secondsLeft % 3600) / 60);
        const seconds = secondsLeft % 60;
        countdownValue.textContent = secondsLeft === 0 ? "00:00" : [
            ...(days ? [`${days} ngày`] : []),
            ...(days || hours ? [`${hours} giờ`] : []),
            `${minutes} phút`, `${seconds} giây`,
        ].join(" ");

        if (secondsLeft > 0 && paymentExpired) {
            paymentExpired = false;
            countdown.classList.remove("is-expired");
            countdown.firstChild.textContent = "Thời gian trên MoMo còn ";
            if (retryButton) retryButton.hidden = true;
        }

        if (secondsLeft === 0 && !paymentExpired) {
            paymentExpired = true;
            countdown.classList.add("is-expired");
            countdown.firstChild.textContent = "Đã hết thời gian hiển thị trên MoMo ";
            if (retryButton && retryUrl) retryButton.hidden = false;
            if (statusLabel && !statusLabel.classList.contains("is-failed")) {
                statusLabel.textContent = "Đang kiểm tra trạng thái thực tế với MoMo...";
            }
        }
    };

    updateCountdown();
    const countdownTimer = window.setInterval(updateCountdown, 1000);

    renderQr(qrBox?.dataset.qrPayload);

    const showSuccess = (result) => {
        posScreen?.dispatchEvent(new Event("pos:show-pending-tab"));
        paymentComplete = true;
        window.clearInterval(countdownTimer);
        const pendingBadge = document.querySelector(".pos-momo-pending-badge");
        const pendingNote = document.querySelector(".pos-momo-pending-summary > p");
        const orderStatus = document.querySelector("[data-order-status]");
        const orderTitle = document.querySelector("[data-order-title]");
        if (pendingBadge) pendingBadge.textContent = "Đã thanh toán";
        if (pendingNote) pendingNote.hidden = true;
        if (orderStatus) orderStatus.hidden = true;
        if (orderTitle) orderTitle.textContent = "Đơn đã thanh toán";
        const paidByMomo = result.payment_method === "momo";
        [
            dialog.querySelector(".dialog-hint"),
            qrBox,
            dialog.querySelector(".pos-momo-bottom-actions"),
            dialog.querySelector(".pos-momo-web-link"),
            countdown,
            statusLabel,
            retryButton,
            orderLink,
            dialog.querySelector(".pos-momo-footnote"),
        ].forEach((element) => {
            if (element) element.hidden = true;
        });

        const eyebrow = dialog.querySelector(".dialog-top .eyebrow");
        const title = dialog.querySelector("#pos-momo-title");
        if (eyebrow) eyebrow.textContent = paidByMomo ? "GIAO DỊCH THÀNH CÔNG" : "ĐƠN HÀNG HOÀN TẤT";
        if (title) title.innerHTML = `<i class="fa-solid fa-circle-check" aria-hidden="true"></i> ${paidByMomo ? "Chuyển khoản thành công" : "Đã thanh toán tiền mặt"}`;

        const successHeading = dialog.querySelector("[data-momo-success-heading]");
        const successNote = dialog.querySelector("[data-momo-success-note]");
        if (successHeading) successHeading.textContent = paidByMomo ? "Đã nhận thanh toán qua MoMo" : "Đơn hàng đã hoàn tất";
        if (successNote) successNote.textContent = paidByMomo
            ? "Giao dịch đã được MoMo xác nhận. Đơn hàng đã hoàn tất."
            : "Đã ghi nhận thanh toán tiền mặt.";

        const summary = dialog.querySelector("[data-momo-success-summary]");
        if (summary) summary.textContent = `Đơn ${result.order_code || ""} · ${new Intl.NumberFormat("vi-VN").format(Number(result.amount || 0))} ₫`;

        [
            ["[data-momo-receipt]", result.receipt_url],
            ["[data-momo-preparation]", result.preparation_url],
            ["[data-momo-both]", result.both_url],
            ["[data-momo-details]", result.details_url],
        ].forEach(([selector, url]) => {
            const link = dialog.querySelector(selector);
            if (!link) return;
            link.hidden = !url;
            if (url) link.href = url;
        });

        if (successPanel) successPanel.hidden = false;
        if (!dialog.open) dialog.show();
    };

    dialog.querySelectorAll("[data-momo-close]").forEach((button) => {
        button.addEventListener("click", () => {
            dialog.close();
        });
    });

    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
    dialog.addEventListener("close", () => {
        if (paymentComplete) window.location.assign(dialog.dataset.salesUrl || window.location.pathname);
    });

    document.querySelectorAll("[data-momo-reopen]").forEach((button) => {
        button.addEventListener("click", () => {
            posScreen?.dispatchEvent(new Event("pos:show-pending-tab"));
            if (!dialog.open) dialog.show();
        });
    });

    dialog.querySelector("[data-momo-finish]")?.addEventListener("click", () => {
        window.location.assign(dialog.dataset.salesUrl || window.location.pathname);
    });

    posScreen?.addEventListener("pos:tab-changed", (event) => {
        if (event.detail.isPending && !dialog.open && !paymentComplete) dialog.show();
    });

    const applyCheckout = (checkout, message) => {
        statusUrl = checkout.status_url;
        switchCashUrl = checkout.switch_cash_url;
        retryUrl = checkout.retry_url || retryUrl;
        expiresAt = Number(checkout.expires_at || 0) * 1000;
        if (checkout.server_now) serverTimeOffset = Number(checkout.server_now) * 1000 - Date.now();
        paymentExpired = false;
        countdown.hidden = false;
        countdown.classList.remove("is-expired");
        countdown.firstChild.textContent = expiresAt ? "Thời gian trên MoMo còn " : "Đang đồng bộ thời gian với MoMo ";
        countdownValue.textContent = expiresAt ? "--:--" : "";
        retryButton.hidden = true;
        retryButton.textContent = "Kiểm tra và tạo mã MoMo mới";
        orderLink.hidden = true;
        if (checkout.order_url) orderLink.href = checkout.order_url;
        statusLabel.classList.remove("is-failed");
        statusLabel.textContent = message || "Đang chờ khách thanh toán...";
        qrBox.hidden = false;
        renderQr(checkout.qr_code_url || checkout.pay_url);

        const webLink = dialog.querySelector(".pos-momo-web-link");
        if (webLink) {
            let allowed = false;
            try {
                const url = new URL(checkout.pay_url);
                allowed = url.protocol === "https:" && ["test-payment.momo.vn", "payment.momo.vn"].includes(url.hostname);
            } catch (error) { /* Không mở liên kết không hợp lệ. */ }
            webLink.hidden = !allowed;
            if (allowed) webLink.href = checkout.pay_url;
        }

        const printLink = dialog.querySelector(".pos-momo-print-link");
        if (printLink) {
            printLink.hidden = !checkout.receipt_qr_url;
            if (checkout.receipt_qr_url) printLink.href = checkout.receipt_qr_url;
        }
        dialog.querySelector(".pos-momo-bottom-actions")?.classList.remove("is-failed");
        updateCountdown();
    };

    retryButton?.addEventListener("click", async () => {
        if (!retryUrl || retryInProgress || paymentComplete) return;
        retryInProgress = true;
        retryButton.disabled = true;
        retryButton.textContent = "Đang kiểm tra MoMo...";
        statusLabel.textContent = "Đang kiểm tra giao dịch cũ trước khi tạo mã mới...";

        try {
            const response = await fetch(retryUrl, {
                method: "POST",
                headers: { Accept: "application/json", "X-CSRF-TOKEN": dialog.dataset.csrfToken || "" },
                cache: "no-store",
            });
            if (!response.ok) throw new Error("Không kiểm tra được giao dịch MoMo. Vui lòng thử lại.");
            const result = await response.json();
            if (result.status === "ready" && result.checkout) {
                applyCheckout(result.checkout, result.message);
                window.setTimeout(checkPayment, 0);
            } else if (result.status === "paid") {
                if (result.status_url) {
                    statusUrl = result.status_url;
                    window.setTimeout(checkPayment, 0);
                } else {
                    window.location.assign(result.order_url || dialog.dataset.salesUrl);
                }
                return;
            } else {
                statusLabel.textContent = result.message || "Chưa thể tạo mã MoMo mới. Vui lòng thử lại sau.";
                statusLabel.classList.toggle("is-failed", result.status === "error");
            }
        } catch (error) {
            statusLabel.textContent = error.message || "Không thể kết nối để tạo mã MoMo mới.";
        } finally {
            retryInProgress = false;
            retryButton.disabled = false;
            if (!retryButton.hidden) retryButton.textContent = "Kiểm tra và tạo mã MoMo mới";
        }
    });

    switchCashButton?.addEventListener("click", async () => {
        if (!switchCashUrl || !switchCashConfirmDialog) return;

        const confirmed = await new Promise((resolve) => {
            switchCashConfirmDialog.addEventListener("close", () => {
                resolve(switchCashConfirmDialog.returnValue === "confirm");
            }, { once: true });
            switchCashConfirmDialog.showModal();
        });
        if (!confirmed) return;

        switchCashButton.disabled = true;
        switchCashButton.textContent = "Đang kiểm tra MoMo...";
        if (statusLabel) statusLabel.textContent = "Đang xác minh giao dịch với MoMo. Chưa ghi nhận tiền mặt...";

        try {
            const response = await fetch(switchCashUrl, {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "X-CSRF-TOKEN": dialog.dataset.csrfToken || "",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ cash_received: true }),
                cache: "no-store",
            });
            const result = await response.json();

            if (result.status === "converted" || result.status === "paid") {
                showSuccess(result);
                return;
            }

            if (statusLabel) {
                statusLabel.textContent = result.message || "Chưa thể đổi sang tiền mặt. Đơn hàng vẫn đang chờ xác nhận.";
                statusLabel.classList.toggle("is-failed", result.status === "error");
            }
            if (result.status === "pending") {
                window.setTimeout(checkPayment, 5000);
            }
        } catch (error) {
            if (statusLabel) {
                statusLabel.textContent = "Không kết nối được MoMo để kiểm tra. Đơn vẫn giữ nguyên, chưa ghi nhận tiền mặt.";
            }
        } finally {
            switchCashButton.disabled = false;
            switchCashButton.textContent = "Khách thanh toán tiền mặt";
        }
    });

    switchCashConfirmDialog?.querySelector("[data-momo-switch-cancel]")?.addEventListener("click", () => {
        switchCashConfirmDialog.close("cancel");
    });
    switchCashConfirmDialog?.querySelector("[data-momo-switch-confirm]")?.addEventListener("click", () => {
        switchCashConfirmDialog.close("confirm");
    });

    const checkPayment = async () => {
        if (!statusUrl || paymentComplete || retryInProgress) return;
        const checkedUrl = statusUrl;

        try {
            const response = await fetch(checkedUrl, {
                headers: { Accept: "application/json" },
                cache: "no-store",
            });
            if (!response.ok) throw new Error("Không kiểm tra được trạng thái giao dịch.");

            const result = await response.json();
            if (paymentComplete || retryInProgress || checkedUrl !== statusUrl) return;
            if (result.status === "paid") {
                showSuccess(result);
                return;
            }
            if (result.status === "failed") {
                statusLabel.textContent = result.message || "Giao dịch không thành công. Vui lòng tạo lại đơn.";
                statusLabel.classList.add("is-failed");
                [qrBox, dialog.querySelector(".pos-momo-web-link"), dialog.querySelector(".pos-momo-print-link"), countdown].forEach((element) => {
                    if (element) element.hidden = true;
                });
                dialog.querySelector(".pos-momo-bottom-actions")?.classList.add("is-failed");
                if (retryButton && retryUrl) {
                    retryButton.hidden = false;
                    retryButton.textContent = "Tạo mã MoMo mới";
                } else if (orderLink?.getAttribute("href")) {
                    orderLink.hidden = false;
                }
                return;
            }
            const confirmedExpiry = Number(result.expires_at || 0) * 1000;
            if (result.server_now) serverTimeOffset = Number(result.server_now) * 1000 - Date.now();
            if (confirmedExpiry !== expiresAt) {
                expiresAt = confirmedExpiry;
                paymentExpired = false;
                countdown.classList.remove("is-expired");
                countdown.firstChild.textContent = expiresAt ? "Thời gian trên MoMo còn " : "Đang đồng bộ thời gian với MoMo ";
                countdownValue.textContent = expiresAt ? "--:--" : "";
                if (retryButton) retryButton.hidden = true;
            }
            if (confirmedExpiry) updateCountdown();
            statusLabel.textContent = paymentExpired
                ? "Thời gian trên MoMo đã hết. Đang kiểm tra trạng thái giao dịch..."
                : result.message || "Đang chờ khách thanh toán...";
        } catch (error) {
            if (retryInProgress || checkedUrl !== statusUrl) return;
            statusLabel.textContent = "Chưa kết nối được MoMo. Hệ thống sẽ thử kiểm tra lại.";
        }

        if (!retryInProgress && checkedUrl === statusUrl) window.setTimeout(checkPayment, 5000);
    };

    checkPayment();
})();
