"""Recognised Hong Kong payment intents, with no free-form SQL or inferred filters."""
import calendar
import re
import unicodedata

HAN=re.compile(r"[一-鿿]")
NUM={n:i for i,n in enumerate("零一二三四五六七八九十")}
NUM.update({"兩":2,"十一":11,"十二":12})
WORDS={'總交易量': 'volume',
 '交易總宗數': 'volume',
 '總交易金額': 'value',
 '平均每宗金額': 'average payment',
 '每宗平均金額': 'average payment',
 '總額': 'value',
 '網上支付': 'online',
 '點對點轉帳': 'P2P',
 '按年變動率':'YoY', '按季變動率':'QoQ', '交易情況':'payments',
 '按年變動': 'YoY',
 '按季變動': 'QoQ',
 '交易包括甚麼': 'include',
 '涵蓋甚麼': 'cover',
 '交易金額單位': 'transaction value units',
 '即時貸記轉帳': 'credit transfers',
 '貸記轉帳': 'credit transfers',
 '即時直接扣帳': 'direct debits',
 '直接扣帳': 'direct debits',
 '批量支付': 'batch payments',
 '轉數快': 'FPS',
 '儲值支付工具': 'SVF',
 '網上消費': 'online',
 '銷售點消費': 'POS',
 '個人對個人轉帳': 'P2P',
 '信用卡': 'credit cards',
 '扣帳卡': 'debit cards',
 '平均每宗交易金額': 'average payment',
 '平均交易金額': 'average payment',
 '平均金額': 'average payment',
 '交易宗數': 'volume',
 '交易量': 'volume',
 '交易總額': 'value',
 '交易金額': 'value',
 '金額': 'value',
 '宗數': 'volume',
 '按年': 'YoY',
 '按季': 'QoQ',
 '增長率': 'growth',
 '增長': 'growth',
 '概述': 'summary',
 '摘要': 'summary',
 '最新': 'latest',
 '比較': 'compare',
 '去年同期': 'same period last year',
 '上一季': 'previous quarter',
 '上一個月': 'previous month',
 '交易': 'payments',
 '與': 'versus',
 '至': 'to',
 '和': 'and',
 '何時推出': 'when launched',
 '的': '',
 '請問': '',
 '是多少': '',
 '有多少': '',
 '呢': '',
 '？': ''}
WORDS.update({
    '快速支付系統':'FPS','快速支付系統轉數快':'FPS','即時轉帳':'credit transfers',
    '銷售點支付':'POS','實體店消費':'POS','網上購物':'online','個人對個人支付':'P2P',
    '轉賬':'transfers','貸記轉賬':'credit transfers','批量付款':'batch payments',
    '簽賬金融卡':'debit cards','扣賬卡':'debit cards','交易筆數':'volume','交易次數':'volume',
    '總宗數':'volume','有多少宗交易':'volume','有幾多宗交易':'volume','有幾多宗':'volume','多少宗':'volume',
    '每筆平均金額':'average payment','每宗交易平均金額':'average payment','平均每筆交易金額':'average payment',
    '平均每宗交易額':'average payment','平均交易額':'average payment','平均每宗幾多錢':'average payment',
    '為何加總有差異':'rounding','數字為何有差異':'rounding','數字為何因四捨五入而略有差異':'rounding','數字為何對不上總數':'rounding','四捨五入':'rounding',
    '提款分類有何變化':'withdrawal classification','提款如何分類':'withdrawal classification',
    '交易額':'value','總值':'value','涉及多少港元':'value','總金額':'value',
    '較去年同期':'YoY','與去年同期相比':'YoY','比去年同期':'YoY','同比':'YoY',
    '較上季':'QoQ','與上季相比':'QoQ','環比上季':'QoQ','比上季':'QoQ',
    '變幅':'growth','升幅':'growth','跌幅':'growth','增幅':'growth','增長了多少':'growth',
    '上季':'previous quarter','上個月':'previous month','上月':'previous month','去年同期':'previous year',
    '最新一季':'latest quarter','最新季度':'latest quarter','最新月份':'latest month',
    '上一季度':'previous quarter','上季度':'previous quarter','上一個季度':'previous quarter',
    '分析':'summary','概覽':'summary','表現如何':'summary','表現':'summary','總結':'summary',
    '何時啟用':'when launched','幾時推出':'when launched','交易包括哪些項目':'include',
    '交易包括什麼':'include','統計範圍':'scope','提款分類有何改變':'withdrawal classification',
    '相比':'compare','哪個較高':'compare','哪個更高':'compare','邊個高':'compare',
    '分別':'','請比較':'compare','對比':'compare','以及':'and','及':'and','跟':'versus',
    '請幫我':'','請列出':'','想知道':'','請提供':'','請問':'','請':'','查詢':'','看看':'',
    '那麼':'','咁':'','那':'','又':'','係幾多':'','幾多':'','多少':'','為何':'why',
    '為甚麼':'why','為什麼':'why','預測':'forecast','用戶數':'users','用戶':'users',
    '合併':'combined','加起來':'combined','合計':'combined','收入':'revenue','市佔率':'market share',
    '的話':'','呢':'','？':'','是':'','為':'','在':'','於':'','共':'','有':'','港元':'HKD'
})
# Longest first so a specific measure wins over the words it contains.
TOKEN=re.compile('|'.join(map(re.escape,sorted(WORDS,key=len,reverse=True))))
NUMBER=r'([一二兩三四五六七八九十]{1,2}|\d{1,2})'
def num(s):
    return int(s) if s.isdigit() else NUM.get(s,0)


def normalize(question,ctx):
    if not HAN.search(question):
        return question
    q=unicodedata.normalize('NFKC',question).strip()
    q=re.sub(r'[「」『』,。?!、:]','',q)
    q=re.sub(r'(?<=[一-鿿]) +| +(?=[一-鿿])','',q)
    if re.fullmatch(r'(?:請)?(?:解釋|分析|說明)?(?:(?:交易總額|交易金額|交易額)的?)?(?:變動原因|變動的原因|升跌原因|主要受甚麼影響|有甚麼啟示|如何解讀|有何啟示|變動由甚麼帶動|是宗數還是金額帶動)',q):
        if not ctx or len(ctx.categories)!=1:
            return None
        return 'value '+ctx.change.replace('level','')+' '+ctx.period+' '+{
            'total':'FPS','credit':'credit cards','debit':'debit cards','online':'SVF online',
            'pos':'SVF POS','p2p':'P2P','rtctp':'credit transfers','rtddp':'direct debits',
            'bat_payment':'batch payments'}[ctx.categories[0]]
    q=re.sub(r'(?:最近|近|過去)'+NUMBER+r'個?(月|季)(?:度)?',lambda m:f" last {num(m[1])} "+('months ' if m[2]=='月' else 'quarters '),q)
    if ' last ' in q:
        q=q.replace('去年同期',' same period last year ')
    q=re.sub(r'(\d{4})年(?:第)?([一二三四1-4])季(?:度)?',lambda m:f" {m[1]}-Q{num(m[2])} ",q)
    q=re.sub(r'(\d{4})年'+NUMBER+'月',lambda m:f" {m[1]}-{num(m[2]):02} ",q)
    q=re.sub(r'(\d{4})年([Qq][1-4])',r' \1-\2 ',q)
    q=q.replace('上一季度','上季').replace('上一季','上季').replace('最新一季','最新季度')
    q=re.sub(r'第?([一二三四1-4])季(?:度)?',lambda m:f" Q{num(m[1])} ",q)
    q=re.sub(NUMBER+'月',lambda m:' '+calendar.month_abbr[num(m[1])]+' ' if 1<=num(m[1])<=12 else ' invalid month 月 ',q)
    q=TOKEN.sub(lambda m:' '+WORDS[m[0]]+' ',q)
    q=' '.join(q.split())
    if not q or HAN.search(q) or len(q)>350:
        return None
    if re.search(r'\b(?:previous year|previous quarter)\b',q) and re.search(r'\b(?:growth|compare|versus)\b',q):
        q=q.replace('previous year','YoY').replace('previous quarter','QoQ')
    return q


LABELS={'total':'轉數快','credit':'信用卡','debit':'扣帳卡','online':'儲值支付工具網上消費',
        'pos':'儲值支付工具銷售點消費','p2p':'個人對個人轉帳','rtctp':'貸記轉帳',
        'rtddp':'直接扣帳','bat_payment':'批量支付'}
MEASURES={'volume':'交易宗數','value':'交易總額','average':'平均每宗交易金額'}


def period(p):
    return p[:4]+'年'+('第'+p[-1]+'季' if 'Q' in p else str(int(p[-2:]))+'月')


def movement(x):
    if not x:
        return '持平'
    return ('上升' if x>0 else '下跌')+(f'{abs(x):.1f}%' if abs(x)>=.05 else '不足0.1%')


def explain(result):
    """Construct the Chinese interpretation only from verified outputs."""
    rows=result.get('claims',[])
    if not rows:
        return source_note(result)
    first=rows[0]
    if len(rows)==2 and first['category']!=rows[1]['category']:
        high,low=sorted(rows,key=lambda c:c['value'],reverse=True)
        gap=high['value']-low['value']
        rate=high['unit']=='%'
        metric=MEASURES[high['metric']]+({'qoq':'按季增長率','yoy':'按年增長率','level':''}[high['change']])
        if not gap:
            return '兩個類別的'+metric+'相同。'
        unit='個百分點' if rate else '宗' if high['metric']=='volume' else '港元'
        amount=f'{gap:,.0f}' if unit=='宗' else f'{gap:,.2f}' if gap>=.005 else '不足0.01'
        return f"{period(high['period'])}，{LABELS[high['category']]}的{metric}較{LABELS[low['category']]}高{amount}{unit}。"
    a=result.get('analysis') or {}
    if 'rates' in a:
        rates=a['rates']
        k=first['metric']
        title=f"與{period(a['prior'])}相比，{LABELS[first['category']]}的{MEASURES[k]}{movement(rates[k])}。"
        if k!='value':
            title+=f"同期交易總額{movement(rates['value'])}。"

        count,size=a['count_effect'],a['size_effect']
        if abs(count)==abs(size):
            detail='交易宗數與平均金額對總額的影響相同。' if not count else '交易宗數及平均金額的影響幅度相同。'
        else:
            larger,other=('交易宗數','平均每宗金額') if abs(count)>abs(size) else ('平均每宗金額','交易宗數')
            detail=larger+'的變動對總額影響較大。'
            if count*size<0:
                detail+=other+'的反向變動抵銷了部分影響。'
        return title+detail+'這是交易總額的算術分解，不能單憑這些數據判斷背後成因。'
    if len(rows)==3 and first['change']=='level':
        values={c['metric']:c['value'] for c in rows}
        return f"{period(first['period'])}，{LABELS[first['category']]}共錄得{values['volume']:,}宗交易，平均每宗為{values['average']:,.2f}港元。平均金額按交易宗數加權，並非中位數。"
    return None


def source_note(result):
    """Keep the quoted text intact. Explain only content present in the selected passage."""
    selected=next((d for d in result.get('documents',[]) if str(d['id'])==result.get('citation')),None)
    if not selected:
        return None
    text=selected['body'].lower()
    patterns=[
        (('fully launched on 30 september 2018',),'轉數快於2018年9月30日全面推出。'),
        (('retail sales','cash advances','credit card'),'信用卡交易包括零售簽帳和現金貸款，不能把交易總額全數視作消費。'),
        (('retail sales','bill payments','debit card'),'扣帳卡交易涵蓋零售購物及繳付帳單。'),
        (('withdrawal','q1/2025','now classified','online spending','p2p','point-of-sale'),
         '由2025年第1季起，部分原屬銷售點消費、網上消費或個人對個人轉帳的交易改列為提款。跨期比較前應先核對分類是否一致。'),
        (('figures may not add up','rounding'),'個別項目經四捨五入後，相加或與公布的總數略有差異。'),
        (('value in hk$ thousand',),'原始金額以千港元列示，換算為港元時須乘以1,000。')]
    note=next((message for terms,message in patterns if all(t in text for t in terms)),None)
    if note and "rounding" in text and "subsequent adjustment" in text:
        note+="金管局其後亦可能修訂數字。"
    return note
