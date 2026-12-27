import sqlite3
import unittest

from quarters import comparisons, FPS_SQL
from svf import parse


class QuarterlyTests(unittest.TestCase):
    def test_calendar_and_weighting(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        db.execute("CREATE TABLE fps(month TEXT, category TEXT, volume INTEGER, cents INTEGER)")
        db.executemany("INSERT INTO fps VALUES(?, 'total', ?, ?)", [
            ("2024-09", 1, 100), ("2024-10", 1, 100), ("2024-11", 1, 100),
            ("2024-12", 8, 1800), ("2025-01", 5, 1000), ("2025-02", 5, 1000),
            ("2025-03", 10, 4000), ("2025-04", 1, 200), ("2025-06", 1, 100)])
        rows = comparisons(db.execute(FPS_SQL))
        self.assertEqual([r["period"] for r in rows], ["2024-Q4", "2025-Q1"])
        self.assertEqual(rows[0]["average"], 2)
        self.assertIsNone(rows[0]["qoq"]["volume"])
        self.assertEqual(rows[1]["qoq"], {"volume": 100, "value": 200, "average": 50})

    def test_gaps_and_zero(self):
        rows = comparisons([dict(period=p, category="pos", volume=v, value=v)
                            for p, v in [("2025-Q1", 2), ("2025-Q3", 0),
                                         ("2025-Q4", 2), ("2026-Q1", 3)]])
        self.assertIsNone(rows[1]["qoq"]["volume"])
        self.assertIsNone(rows[1]["average"])
        self.assertIsNone(rows[2]["qoq"]["volume"])
        self.assertEqual(rows[-1]["yoy"]["value"], 50)

    def test_annex(self):
        block = " Spending Payment 10 10 10 Point-of-sale 7 7 7 Online 3 3 3 P2P Funds Transfer 2 2 2 Change "
        text = ("Q2 2025 Q1 2026 Q2 2026 Total number of transactions ('000)" +
                block + "Total value of transactions (HK$ Mn)" + block)
        self.assertEqual(list(parse(text))[-1], ("2026-Q2", "p2p", 2000, 2000000))
        for bad in ("HK$ Mn", "Q1 2026", "Online", "10 10 10"):
            with self.assertRaises(ValueError):
                list(parse(text.replace(bad, "invalid")))
