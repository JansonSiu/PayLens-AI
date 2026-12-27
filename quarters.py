"""Quarterly measures. Join baselines by calendar key, never by row position."""
FPS_SQL = """
WITH tagged AS (
    SELECT substr(month,1,4) || '-Q' ||
           (1 + (cast(substr(month,6,2) AS INTEGER)-1)/3) AS period,
           category, month, volume, cents
    FROM fps
)
SELECT period, category, sum(volume) AS volume, sum(cents)/100.0 AS value
FROM tagged GROUP BY period, category
HAVING count(DISTINCT month)=3 ORDER BY period, category
"""


def comparisons(records):
    indexed = {}
    rows = []
    for record in records:
        row = dict(record)
        period = row["period"]
        ordinal = int(period[:4])*4 + int(period[-1])
        row["average"] = row["value"]/row["volume"] if row["volume"] else None
        indexed[ordinal, row["category"]] = row
        rows.append(row)
    for (ordinal, category), row in indexed.items():
        for name, offset in (("qoq", 1), ("yoy", 4)):
            prior = indexed.get((ordinal-offset, category))
            row[name] = {
                k: (row[k]/prior[k]-1)*100
                if prior and prior[k] and row[k] is not None else None
                for k in ("volume", "value", "average")
            }
    return rows
