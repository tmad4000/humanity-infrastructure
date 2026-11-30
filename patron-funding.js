// Server-only. An absent, disabled, or malformed binding never contributes markup.
function patronFundingHtml(binding) {
  if (typeof binding !== 'string') return '';
  try {
    const report = JSON.parse(binding);
    if (report?.published !== true) return '';
    const hasFields = (value, fields) => value && typeof value === 'object'
      && !Array.isArray(value) && Object.keys(value).length === fields.length
      && fields.every(key => Object.hasOwn(value, key));
    if (!hasFields(report, ['published', 'asOf', 'receivedCents', 'feesCents', 'paidCents', 'projects'])) return '';
    if (typeof report.asOf !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(report.asOf)) return '';
    const day = new Date(report.asOf + 'T00:00:00Z');
    if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== report.asOf) return '';

    const {receivedCents, feesCents, projects} = report;
    let {paidCents} = report;
    const validAmount = value => value === null || (Number.isSafeInteger(value) && value >= 0);
    if ((receivedCents !== null && !Number.isSafeInteger(receivedCents))
      || !validAmount(feesCents) || !validAmount(paidCents)) return '';
    const available = receivedCents === null || feesCents === null ? null : Math.max(0, receivedCents - feesCents);
    let unassigned = null;
    const currency = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
    const amount = cents => cents === null
      ? '<span class="funding-pending">Unpublished</span>' : currency.format(cents / 100);
    const rows = [];
    if (projects !== null) {
      if (!Array.isArray(projects)) return '';
      const names = new Set();
      let assigned = 0, paidSubtotal = 0;
      let allPlansKnown = true, allTransfersKnown = true;
      for (const project of projects) {
        if (!hasFields(project, ['name', 'plannedCents', 'paidCents'])) return '';
        if (typeof project.name !== 'string' || !validAmount(project.plannedCents) || !validAmount(project.paidCents)) return '';
        const name = project.name.trim();
        if (!name || names.has(name.toLowerCase())) return '';
        names.add(name.toLowerCase());
        if (project.plannedCents === null) allPlansKnown = false;
        else assigned += project.plannedCents;
        if (project.paidCents === null) allTransfersKnown = false;
        else paidSubtotal += project.paidCents;
        const label = name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        rows.push(`<tr><th scope="row">${label}</th><td class="num">${amount(project.plannedCents)}</td><td class="num">${amount(project.paidCents)}</td></tr>`);
      }
      if (!Number.isSafeInteger(assigned) || !Number.isSafeInteger(paidSubtotal)) return '';
      if (available !== null && assigned > available) return '';
      if (paidCents !== null && (paidSubtotal > paidCents || (allTransfersKnown && paidSubtotal !== paidCents))) return '';
      if (paidCents === null && allTransfersKnown) paidCents = paidSubtotal;
      if (allPlansKnown && available !== null) unassigned = available - assigned;
    }

    const figures = [['Received after refunds', receivedCents], ['Processing fees', feesCents],
      ['Available to allocate this month', available], ['Paid to projects', paidCents]];
    const stats = figures.map(([label, value]) => `<div><dt>${label}</dt><dd>${amount(value)}</dd></div>`).join('');
    const month = day.toLocaleString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'});
    const asOf = day.toLocaleString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
    let breakdown = '<p>The project breakdown is pending.</p>';
    if (projects !== null) {
      breakdown = rows.length ? `<table><caption class="sr-only">Project funding for the reporting month, in USD</caption><thead><tr><th scope="col">Project</th><th class="num" scope="col">Planned</th><th class="num" scope="col">Paid</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
        : '<p>No project allocations or payouts are recorded for this period.</p>';
    }
    let allocation = '';
    if (unassigned !== null) {
      const bar = available > 0 ? `<progress value="${available - unassigned}" max="${available}" aria-label="Share of the monthly pool assigned to projects"></progress>` : '';
      allocation = `<div class="funding-progress">${amount(unassigned)} still to allocate${bar}</div>`;
    }
    return `<div data-funding-published><p class="funding-period">${month} · Through ${asOf} · USD</p><dl class="funding-totals">${stats}</dl>${allocation}<div class="funding-projects"><h3>Funding by project</h3>${breakdown}</div></div>`;
  } catch {
    return '';
  }
}
