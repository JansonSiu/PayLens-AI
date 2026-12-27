import unittest
import csv
from pathlib import Path
from fastapi.testclient import TestClient
from app import app


class DemoTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app,base_url="http://127.0.0.1")
        self.addCleanup(self.client.close)

    def ask(self,q,ctx=None):
        return self.client.post('/api/research',json=dict(question=q,context=ctx)).raise_for_status().json()

    def test_weighted_average(self):
        data=self.client.get('/api/fps').json()
        rows=[r for r in data['rows'] if r['category']=='total' and r['month']>='2026-10']
        self.assertEqual(len(rows),3)
        expected=sum(r['value'] for r in rows)/sum(r['volume'] for r in rows)
        claim=self.ask('Average FPS payment Q4 2026')['claims'][0]
        self.assertAlmostEqual(claim['value'],expected)
        for url in claim['urls']:
            self.assertTrue(self.client.get(url).json()['synthetic'])

    def test_language_and_context(self):
        en=self.ask('SVF online value QoQ 2026-Q4')
        zh=self.ask('2026年第4季網上消費交易總額按季變動')
        self.assertEqual(en['claims'],zh['claims'])
        result=self.ask('請解釋交易總額的變動原因。',zh['context'])
        self.assertEqual(result['context'],en['context'])
        a=result['analysis']
        self.assertAlmostEqual(a['count_effect']+a['size_effect'],a['net'])

    def test_refusal_and_isolation(self):
        self.assertEqual(self.ask('Predict FPS volume in 2027')['status'],'refused')
        self.assertEqual(self.client.get('/data/synthetic.sqlite').status_code,404)
        self.assertEqual(self.client.post('/api/rag',json={'question':'Latest FPS volume'}).status_code,403)

    def test_published_fixture(self):
        rows=self.client.get('/demo-data/svf').json()['rows']
        with (Path(__file__).parents[1]/'docs/synthetic-svf.csv').open() as f:
            fixture=list(csv.DictReader(f))
        self.assertEqual(len(fixture),24)
        self.assertEqual(sorted((r['period'],r['category'],r['volume'],r['value']) for r in rows),
                         sorted((r['quarter'],r['channel'],int(r['transaction_count']),int(r['value_hkd'])) for r in fixture))

    def test_reports(self):
        for key in ('online','credit','debit','pos','p2p','total'):
            r=self.client.post('/api/report',json=dict(period='2026-Q4',category=key)).raise_for_status().json()
            self.assertEqual(r['engine'],'baseline')
            self.assertTrue(all(u.startswith('/demo-data/') for u in r['sources']))
