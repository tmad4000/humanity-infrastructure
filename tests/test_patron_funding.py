from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from patron_funding import funding_html


def report(**changes):
    fields = dict(asOf="2026-11-29", receivedCents=None, plannedCents=None,
                  paidCents=None, projects=None)
    fields.update(changes)
    return funding_html(fields)


class FundingReportTest(unittest.TestCase):
    def test_pending_is_distinct_from_verified_zero(self):
        pending = report(asOf=None)
        self.assertEqual(pending.count("Unpublished"), 3)
        self.assertNotIn("$0.00", pending)
        with self.assertRaises(ValueError):
            report(asOf=None, receivedCents=0)
        partial = report(receivedCents=0, paidCents=0)
        self.assertEqual(partial.count("$0.00"), 2)
        self.assertIn("The project breakdown will appear", partial)

    def test_project_amounts_and_reconciliation(self):
        rows = [dict(name="Core <kit>", plannedCents=500, paidCents=125),
                dict(name="Another project", plannedCents=25, paidCents=0)]
        result = report(receivedCents=-25, plannedCents=600, projects=rows)
        self.assertIn("Core &lt;kit&gt;", result)
        self.assertIn("−$0.25", result)
        self.assertIn("<dd>$1.25</dd>", result)
        self.assertIn('<progress value="125" max="600">', result)
        with self.assertRaises(ValueError):
            report(paidCents=100, projects=rows)
        with self.assertRaises(ValueError):
            report(plannedCents=500, projects=rows)
        with self.assertRaises(ValueError):
            report(projects=rows + rows)

    def test_partial_project_amounts(self):
        rows = [dict(name="One", plannedCents=400, paidCents=None)]
        result = report(plannedCents=400, projects=rows)
        self.assertNotIn("<progress", result)
        self.assertNotIn("$0.00", result)
        self.assertIn("<dd>$0.00</dd>", report(paidCents=0, projects=rows))
        self.assertIn("<dd>$0.00</dd>", report(projects=[]))
