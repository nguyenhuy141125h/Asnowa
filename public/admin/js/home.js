(() => {
    const chart = document.querySelector('.home-dashboard .revenue-chart');
    if (!chart) return;

    const plot = chart.querySelector('.chart-plot');
    const tooltip = chart.querySelector('[data-chart-tooltip]');
    const date = tooltip?.querySelector('[data-chart-tooltip-date]');
    const value = tooltip?.querySelector('[data-chart-tooltip-value]');
    const bars = chart.querySelectorAll('.revenue-bar');
    if (!plot || !tooltip || !date || !value) return;

    const hide = () => {
        tooltip.setAttribute('aria-hidden', 'true');
        bars.forEach((bar) => bar.classList.remove('is-active'));
    };

    const show = (bar) => {
        const fill = bar.querySelector('.revenue-bar-fill');
        if (!fill) return;

        hide();
        date.textContent = bar.dataset.date;
        value.textContent = bar.dataset.value;
        tooltip.setAttribute('aria-hidden', 'false');
        bar.classList.add('is-active');

        const plotBounds = plot.getBoundingClientRect();
        const fillBounds = fill.getBoundingClientRect();
        const center = fillBounds.left + fillBounds.width / 2 - plotBounds.left;
        const halfWidth = tooltip.offsetWidth / 2;
        const left = Math.max(halfWidth, Math.min(plotBounds.width - halfWidth, center));
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${fillBounds.top - plotBounds.top}px`;
    };

    bars.forEach((bar) => {
        bar.addEventListener('pointerenter', () => show(bar));
        bar.addEventListener('pointerleave', () => {
            if (document.activeElement !== bar) hide();
        });
        bar.addEventListener('focus', () => show(bar));
        bar.addEventListener('blur', hide);
        bar.addEventListener('click', () => show(bar));
    });

    chart.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') hide();
    });
    document.addEventListener('pointerdown', (event) => {
        if (!chart.contains(event.target)) hide();
    });
    window.addEventListener('resize', hide);
})();
