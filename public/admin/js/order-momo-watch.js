(() => {
    const notice = document.querySelector("[data-momo-cash-watch]");
    if (!notice) return;

    const statusUrl = notice.dataset.statusUrl;
    const message = notice.querySelector("[data-momo-cash-watch-message]");
    let stopped = false;
    let attempts = 0;

    const checkStatus = async () => {
        if (stopped || !statusUrl) return;

        try {
            const response = await fetch(statusUrl, {
                headers: { Accept: "application/json" },
                cache: "no-store",
            });
            if (!response.ok) throw new Error("Không thể kiểm tra trạng thái thanh toán.");

            const result = await response.json();
            if (result.status === "late_paid") {
                notice.classList.remove("order-payment-alert-pending");
                notice.classList.add("order-payment-alert-danger");
                notice.setAttribute("role", "alert");
                const heading = notice.querySelector("strong");
                if (heading) heading.textContent = "MoMo đã thanh toán sau khi đơn đổi sang tiền mặt.";
                if (message) {
                    const transaction = result.transaction_code ? ` Mã giao dịch: ${result.transaction_code}.` : "";
                    message.textContent = `${result.message || "Cần xử lý hoàn tiền."}${transaction}`;
                }
                stopped = true;
                return;
            }
            if (result.status === "cash_paid" && result.watch_complete) {
                notice.remove();
                stopped = true;
                return;
            }
        } catch (error) {
            // IPN remains the server-side fallback if the status query is temporarily unavailable.
        }

        attempts += 1;
        if (attempts >= 60) {
            if (message) message.textContent = "Đang chờ kết quả cuối từ MoMo. Hệ thống sẽ tiếp tục kiểm tra khi MoMo gửi thông báo giao dịch.";
            stopped = true;
            return;
        }
        window.setTimeout(checkStatus, 15000);
    };

    window.setTimeout(checkStatus, 1000);
})();
