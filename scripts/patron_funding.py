"""Build the public patron funding section from a reviewed monthly snapshot."""
from datetime import date
from html import escape


def amount(cents, *, signed=False):
    if cents is None:
        return '<span class="funding-pending">Unpublished</span>'
    if type(cents) is not int or (not signed and cents < 0):
        raise ValueError("Invalid USD amount in cents")
    whole, fraction = divmod(abs(cents), 100)
    return f'{"−" if cents < 0 else ""}${whole:,}.{fraction:02d}'


def funding_html(report):
    received = report["receivedCents"]
    planned = report["plannedCents"]
    paid = report["paidCents"]
    projects = report["projects"]
    as_of = report["asOf"]
    if as_of is None:
        if any(value is not None for value in (received, planned, paid, projects)):
            raise ValueError("A public funding snapshot needs a reconciliation date")
        period = "The first monthly report is pending."
    else:
        cutoff = date.fromisoformat(as_of)
        period = f'{cutoff:%B %Y} · Through {cutoff:%B} {cutoff.day}, {cutoff.year} · USD'

    rows = []
    if projects is not None:
        assigned = 0
        names = set()
        for project in projects:
            name = project["name"].strip()
            if not name or name.casefold() in names:
                raise ValueError("Each funding row needs a distinct project name")
            names.add(name.casefold())
            budget = project["plannedCents"]
            sent = project["paidCents"]
            rows.append(f'<tr><th scope="row">{escape(name)}</th>'
                        f'<td class="num">{amount(budget)}</td><td class="num">{amount(sent)}</td></tr>')
            if budget is not None:
                assigned += budget
        sent_values = [row["paidCents"] for row in projects if row["paidCents"] is not None]
        subtotal = sum(sent_values)
        complete = len(sent_values) == len(projects)
        if paid is None and complete:
            paid = subtotal
        elif paid is not None and (subtotal > paid or (complete and subtotal != paid)):
            raise ValueError("Project payouts do not reconcile to the paid total")
        if planned is not None and assigned > planned:
            raise ValueError("Assigned project amounts exceed the planned monthly budget")

    figures = (("Received from patrons", amount(received, signed=True)),
               ("Planned for projects", amount(planned)), ("Paid to projects", amount(paid)))
    stats = "".join(f'<div><dt>{label}</dt><dd>{value}</dd></div>' for label, value in figures)
    progress = ""
    if planned and paid is not None:
        progress = ('<label class="funding-progress">Share of planned funding paid'
                    f'<progress value="{min(paid, planned)}" max="{planned}"></progress></label>')
    if rows:
        body = ('<table><caption class="sr-only">Project funding for the reporting month, in USD</caption>'
                '<thead><tr><th scope="col">Project</th><th scope="col" class="num">Planned</th>'
                '<th scope="col" class="num">Paid</th></tr></thead>'
                f'<tbody>{"".join(rows)}</tbody></table>')
    elif projects is None:
        body = '<p>The project breakdown will appear here when it is published.</p>'
    else:
        body = '<p>No project allocations or payouts are recorded for this period.</p>'

    return (f'<p class="funding-period">{period}</p><dl class="funding-totals">{stats}</dl>{progress}'
            f'<div class="funding-projects"><h3>Funding by project</h3>{body}</div>')
