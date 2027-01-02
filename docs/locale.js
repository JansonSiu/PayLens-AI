// Hong Kong Traditional Chinese. Internal series keys and raw API data stay unchanged.
let zh=localStorage.paylensLanguage==='zh-HK'
const zhDate=m=>m.slice(0,4)+'年'+(m.includes('-Q')?'第'+m.at(-1)+'季':Number(m.slice(5))+'月')
function zhCompact(n){
  for(const [scale,unit] of [[1e12,'萬億'],[1e8,'億'],[1e4,'萬'],[1,'']]){
    if(Math.abs(n)>=scale||scale===1)return exact(n/scale)+unit
  }
}
const translations=new Map(`Synthetic data|模擬數據
Synthetic datasets and calculation methods|模擬資料及計算方法
Synthetic monthly HKD payments.|模擬每月港元交易。
Home|首頁
Analytics|數據分析
Assistant|研究助理
Reports|報告
Sources|資料來源
Evaluation|評估
Market Briefing|市場概覽
Market Analytics|市場分析
AI Research Assistant|AI 研究助理
Research Reports|研究報告
Data Sources|數據來源
AI Evaluation|AI 評估
Switch to light mode|切換至淺色模式
Switch to dark mode|切換至深色模式
Main|主選單
Hong Kong Faster Payment System (FPS)|香港快速支付系統「轉數快」
HKD FPS · Complete calendar quarters only|港元轉數快 · 僅包括完整季度
Hong Kong-issued payment cards|香港發行的支付卡
Rounded estimates|經四捨五入的估算值
Dataset and frequency|數據集及頻率
Payment category|支付類別
Reporting period|統計期
FPS · Monthly|轉數快 · 每月
FPS · Quarterly|轉數快 · 每季
SVF · Quarterly|儲值支付工具 · 每季
Cards · Quarterly|支付卡 · 每季
All payments|所有交易
Real-time credit transfers|即時貸記轉帳
Real-time direct debits|即時直接扣帳
Batch payments|批量支付
FPS credit transfers|轉數快貸記轉帳
FPS direct debits|轉數快直接扣帳
FPS batch payments|轉數快批量支付
SVF online spending|儲值支付工具網上消費
SVF point of sale|儲值支付工具銷售點消費
SVF P2P transfers|儲值支付工具個人對個人轉帳
SVF online|儲值支付工具網上消費
SVF POS|儲值支付工具銷售點消費
SVF P2P|儲值支付工具個人對個人轉帳
Online spending|網上消費
Point-of-sale spending|銷售點消費
P2P transfers|個人對個人轉帳
Credit cards|信用卡
Debit cards|扣帳卡
Faster Payment System|快速支付系統「轉數快」
Stored value facilities|儲值支付工具
Hong Kong-issued cards|香港發行的支付卡
Read report|閱讀報告
Explore analytics|查看分析
Key indicators|主要指標
Measure|指標
Current|本期
Monthly|每月
Quarterly|每季
Card activity|支付卡交易
Channel activity|各渠道交易
Transaction count by channel|按渠道劃分的交易宗數
Transaction count by card type|按卡種劃分的交易宗數
P2P transfers are separate from spending.|個人對個人轉帳與消費分開統計。
credit cards in circulation. Credit and debit activity may overlap.|張流通信用卡。信用卡及扣帳卡交易可能重疊。
Transaction volume|交易宗數
Transaction value|交易金額
Average payment|平均每宗交易金額
Export CSV|匯出 CSV
vs last quarter|較上季
vs last year|較去年同期
Selected period|所選期間
Prior year|去年同期
Line chart|折線圖
Bar chart|棒形圖
All|全部
Select a later period to see a trend.|請選擇較後的統計期以查看趨勢。
Drag across dates to compare|拖曳選取日期作比較
Clear comparison|清除比較
Low|最低
High|最高
Payment mix|支付組合
All FPS payments by volume|轉數快各類交易宗數佔比
All FPS payments by value|轉數快各類交易金額佔比
Select a channel to see the exact count.|選擇渠道查看實際宗數。
Select a channel to see the exact value.|選擇渠道查看實際金額。
Online share of spending|網上消費佔比
Online and point of sale|網上及銷售點消費
P2P transfers are excluded from spending. Shares use rounded channel figures.|消費不包括個人對個人轉帳。佔比按已四捨五入的渠道數據計算。
Reported by HKMA|香港金融管理局公布
Credit cards in circulation|流通信用卡總數
Credit includes retail sales and cash advances. Debit covers retail sales and bill payments.|信用卡交易包括零售簽帳及現金貸款。扣帳卡交易包括零售購物及繳費。
Debit circulation is unavailable. Credit and debit activity may overlap, so the figures are shown separately.|未有流通扣帳卡數據。兩類交易可能重疊，因此分開列示。
Card comparison|支付卡比較
Channel comparison|渠道比較
Monthly breakdown|每月明細
Quarterly breakdown|每季明細
Month|月份
Quarter|季度
Card type|卡種
Channel|渠道
Payments|交易宗數
Value (HKD)|交易金額（港元）
Average (HKD)|平均每宗金額（港元）
Volume|宗數
Value|金額
Average|平均金額
YoY|按年
QoQ|按季
trend|趨勢
Compare periods|比較不同期間
Range ending|截至
Compare with|比較基準
Previous range|上一期間
Previous quarter|上一季
Previous month|上一個月
Same time last year|去年同期
Choose a later reporting period to compare two complete ranges.|請選擇較後的統計期，以比較兩個完整期間。
Checking both ranges…|正在核對兩個期間…
Change|變動
Count effect|宗數變動的影響
Size effect|平均金額變動的影響
What to check next|建議跟進
Calculation and sources|計算方法及資料來源
Average payment is total HKD divided by total payments in each range. Growth uses the earlier range as its base. Displayed figures are rounded.|平均金額為各期間的港元交易總額除以交易總宗數。增長率以上一期間為基準。顯示數字已四捨五入。
These effects describe the arithmetic. Testing causes requires additional data.|以上為算術分解，查證成因需要其他資料。
HKMA rounds the underlying totals. Small changes are estimates.|金管局公布的總數已四捨五入，微小變動僅屬估算。
September 2018 includes only the FPS launch day. This comparison has a partial baseline.|2018年9月僅包括轉數快推出當日，基準期數據並不完整。
Download finding|下載研究結果
Download chat|下載對話
Download conversation|下載研究對話
HKMA datasets, reporting periods and calculation methods|金管局數據集、統計期及計算方法
Data freshness|數據更新狀況
Last successful check|上次成功核對
Last attempt|上次嘗試
Latest|最新
Checked|已核對
Snapshot retrieved|已擷取數據
Retrieved|擷取時間
Check time unavailable|未有核對時間
Snapshot restored|已還原數據
Check overdue|逾期未核對
Update failed|更新失敗
Revisions recorded|有修訂紀錄
Selected period revised|所選期間已修訂
The update check succeeded. Reporting periods reflect the latest figures in this snapshot.|更新核對成功。統計期反映本次數據的最新資料。
The last check failed. The previous validated snapshot remains available.|上次核對失敗，仍可查閱先前已驗證的資料。
The last successful check was over 48 hours ago. Check the local update job.|距上次成功核對已超過48小時，請檢查本機更新排程。
A previous snapshot was restored. Check the source dates before using these figures.|已還原較早的數據。使用前請先核對資料日期。
No scheduled check is recorded. See the retrieval dates below.|未有定時核對紀錄，請參閱下方擷取日期。
This release uses a fixed snapshot. Scheduled updates run only in the private app.|此版本使用固定的數據，僅私人版本會定時更新。
No changes to earlier figures recorded in this snapshot.|未有過往數字的修訂紀錄。
Latest recorded correction for each figure still in this snapshot. Values are shown before display rounding.|列出與現有數據相符的最近一次修訂。數值未經顯示格式的四捨五入。
Period|統計期
Series|系列
Previous|修訂前
Revised|修訂後
Detected (HKT)|發現時間（香港時間）
Circulation|流通量
Reporting notes|統計備註
Monthly HKD payments from the HKMA Monthly Statistical Bulletin. Quarterly totals require three complete months.|港元支付數據來自金管局《金融數據月報》。季度總數須包括三個完整月份。
Quarterly online spending, point-of-sale spending and P2P transfers since the withdrawal reclassification in Q1 2025.|自2025年第1季提款交易重新分類起，按季列出網上消費、銷售點消費及個人對個人轉帳。
Counts in thousands and values in HK$ millions are converted to payments and HKD. Rounding affects averages and growth. Do not add FPS and SVF figures.|千宗及百萬港元已換算為宗數及港元。四捨五入會影響平均值及增長率。轉數快與儲值支付工具數據不可相加。
Quarterly credit and debit card activity. Credit includes cash advances. Debit includes retail sales and bill payments.|按季列出信用卡及扣帳卡交易。信用卡交易包括現金貸款，扣帳卡交易包括零售購物及繳費。
Credit and debit activity may overlap. Do not add the series. HKMA reports counts in thousands and values in HK$ millions. PayLens uses the newest reviewed comparative column.|兩類交易可能重疊，不可相加。金管局以千宗及百萬港元列示數據。PayLens 採用最新經核對的比較欄數據。
HKMA reports values in thousands of HKD. PayLens multiplies them by 1,000. September 2018 covers the launch on 30 September. Monthly data can change. Retrieved|金管局以千港元列示金額，PayLens 將數值乘以1,000。2018年9月僅涵蓋9月30日推出當天。每月數字或會修訂。擷取時間
The API does not provide publication dates.|API 未提供公布日期。
Reading the figures|數據解讀
Average payment equals total value divided by payment count. Quarter-on-quarter growth compares adjacent calendar quarters. Year-on-year growth compares the same period a year earlier. A dash means no valid comparison is available.|平均每宗交易金額為交易總額除以總宗數。按季增長比較相鄰兩季，按年增長比較去年同期。破折號表示沒有合適的比較數據。
Card annex|支付卡附件
SVF annex|儲值支付工具附件
FPS volume|轉數快交易宗數
FPS value|轉數快交易金額
Source|來源
Hong Kong Monetary Authority|香港金融管理局
(HKMA) owns the source data and all related intellectual property rights. Calculations by PayLens AI. Independent project. Users must comply with|（金管局）擁有原始資料及所有相關知識產權。計算由獨立項目 PayLens AI 提供。使用者須遵守
HKMA terms|金管局使用條款
and applicable law.|及適用法律。
Ask PayLens|向 PayLens 提問
Open assistant|開啟研究助理
Local calculations|本機計算
Include a channel and period, or try a suggested question.|請輸入渠道和統計期，或選用建議問題。
Use the filters to tailor suggested questions.|調整篩選條件以更改建議問題。
Calculations|數據計算
Local RAG|本機 RAG
Clear history|清除紀錄
Research engine|研究模式
What would you like to explore?|你想研究甚麼？
Search HKMA documents and check figures with local Qwen.|搜尋金管局文件，並以本機 Qwen 核對數字。
Ask about payment figures, growth or how HKMA defines a measure.|查詢支付數據、增長率或金管局的統計定義。
Check AI responses against the cited documents.|請根據引用文件核對 AI 回覆。
For figures, include a period or use “latest”. Definitions need no date.|查詢數據時請註明統計期或輸入「最新」。查詢定義毋須日期。
History clears on reload.|重新載入後對話會清除。
Financial question|金融數據問題
Conversation|研究對話
Send question|發送問題
Ask about|查詢
Ask|提問
Checking…|正在核對…
Print / PDF|列印 / PDF
Checking local records…|正在核對本機紀錄…
Searching HKMA documents…|正在搜尋金管局文件…
New topic|新主題
Following|沿用主題
Applied context|已套用上文
Checked against local records|已與本機紀錄核對
Source passage retrieved|已擷取原文
View calculation|查看計算
Calculation|計算方法
Facts|原始數據
Interpretation|解讀
Period total|期內總數
HKD / payments|港元總額 ÷ 交易宗數
Verified calendar totals · Local calculation|已核對期間總數 · 本機計算
Break down the change in turnover|交易總額變動分析
HKMA definition|金管局定義
HKMA source excerpt|金管局原文
Selected passage|選取段落
Supporting passage|參考段落
Explore the same period|查詢同一期間
Review against source|請核對原文
AI summary|AI 摘要
AI follow-up|AI 跟進問題
HKD FPS only. September 2018 was the launch month. Source figures may be revised.|僅涵蓋港元轉數快。服務於2018年9月推出，原始數字或會修訂。
SVF counts and values are rounded. Comparable coverage begins in Q1 2025.|儲值支付工具數字已四捨五入，可比較數據由2025年第1季開始。
Calculations use unrounded inputs. Local checks cannot confirm the intended meaning of a question.|計算採用顯示前的數值。本機核對無法確認是否完全理解問題原意。
Market intelligence|市場研究
Baseline · Calculated brief|基準版 · 數據簡報
Local Qwen · Review draft|本機 Qwen · 待審閱初稿
Generate AI brief|生成 AI 簡報
Regenerate|重新生成
Download Markdown|下載 Markdown
Print / Save PDF|列印／儲存 PDF
Checking data…|正在核對數據…
Reviewing HKMA evidence with local Qwen…|正在以本機 Qwen 審閱金管局資料…
What changed turnover?|交易總額變動原因分析
Product implications|產品策略啟示
Market context|市場背景
Scope and limitations|範圍及限制
Historical figures|歷史數據
Credit and debit activity|信用卡及扣帳卡交易
Hong Kong payments|香港支付市場
Monthly market brief|每月市場簡報
Quarterly market brief|季度市場簡報
Large totals are abbreviated to two decimal places.|大額數字以簡寫顯示，最多保留兩位小數。
HKMA reports counts in thousands and values in HK$ millions. Average payments are estimates from rounded totals.|金管局以千宗及百萬港元列示數據，平均金額按已四捨五入的總數估算。
Average size equals total value divided by payment count. Growth is calculated before display rounding. Investigative suggestions require additional data.|平均金額為交易總額除以總宗數。增長率在顯示數字四捨五入前計算。建議的分析需額外數據支持。
No comparable baseline|沒有可比較的基準期
The selected period has no comparable earlier period in this series.|此系列沒有較早的可比較期間。
More payments, less turnover|交易宗數上升，總額下跌
Fewer payments, higher turnover|交易宗數下跌，總額上升
Average payment size held steady|平均每宗交易金額持平
Average payment size increased|平均每宗交易金額上升
Average payment size decreased|平均每宗交易金額下跌
Check processing cost per transaction before expanding capacity for smaller payments.|為小額支付增加處理容量前，請先檢視每宗交易的處理成本。
Check whether a few large payments are masking a decline in transaction frequency.|檢視少數大額交易是否掩蓋了交易頻率下降的情況。
Check whether changes in payment count and size are offsetting each other.|檢視交易宗數與平均金額的變動是否互相抵銷。
Review peak processing loads against capacity.|比較繁忙時段的交易量與處理容量。
Check where activity fell before changing capacity plans.|調整處理容量前，先找出交易減少的環節。
Compare median payment size with the mean to test whether large transactions skewed the result.|比較交易金額的中位數與平均值，檢視大額交易有否拉高平均值。
Compare credit transfers, direct debits and batch payments to identify which contributed most.|比較貸記轉帳、直接扣帳及批量支付，找出影響最大的類別。
HKD FPS excludes other payment systems. September 2018 was the launch month. Monthly counts vary with calendar length.|港元轉數快數據不包括其他支付系統。服務於2018年9月推出。各月日數會影響交易宗數。
SVF figures are rounded. Some payments were reclassified as withdrawals in Q1 2025. P2P is a transfer category, separate from spending.|儲值支付工具數字已四捨五入。部分交易於2025年第1季重新分類為提款。個人對個人轉帳並不屬於消費。
Do not add the series because they may overlap.|兩個系列可能重疊，不可相加。
Counts and values are rounded.|宗數及金額已四捨五入。
The data do not identify unique users, revenue or causes of change.|數據無法識別獨立用戶、收入或變動成因。
Automated checks for financial answers, source retrieval and response time|自動評估金融問題答案、資料檢索及回應時間
Loading benchmark…|正在載入評估結果…
Local v0.9 holdout|本機 v0.9 保留測試集
Local v0.6 holdout including cards|本機 v0.6 保留測試集（包括支付卡）
Archived v0.4 holdout|已封存 v0.4 保留測試集
117 new financial combinations, six document questions and nine refusal checks. Both modes declined a combined FPS and SVF request with the wrong reason. Recorded before the Q3 SVF update.|包括117項新金融數據組合、6條文件問題及9項拒答測試。兩種模式均拒絕合併轉數快及儲值支付工具數字，但理由有誤。測試於第3季儲值支付工具更新前完成。
Automated scoring · Predictions saved before scoring|自動評分 · 評分前已儲存答案
Baseline|基準模式
Financial answers|金融問題答案
Source passages|資料段落
Expected refusals|預期拒答
Median time|回應時間中位數
Numeric scores cover the shared calculation tools. Passage checks cover source and key text. The baseline has no document search. One reviewer separately assessed 32 bilingual answer pairs. Templates and methodology topics can overlap earlier tests.|數值評分涵蓋共用計算工具。段落測試核對來源及關鍵文字。基準模式不設文件搜尋。一名評審另行評估了32組中英文答案。範本及方法論主題或與過往測試重疊。
Passage retrieval|段落檢索
Developer-written checks of search rankings. Each query has an expected phrase in an HKMA passage.|由開發者設計的搜尋排名測試。每項查詢均對應金管局文件中的預期字句。
Expected phrase|預期字句
Hybrid|混合檢索
Within top|首幾項內
These checks measure retrieval only. Generated explanations require separate review.|此測試只評估檢索效果，生成的解釋須另行審閱。
Baseline regression benchmark|基準模式回歸測試
Known regression questions · Automated checks only|已知回歸問題 · 僅自動核對
Count|數目
Rate|比率
Questions passed|通過問題
Numerical agreement|數值相符
Citation matches|引用相符
Unsupported numerical claims|欠缺支持的數值陳述
Median|中位數
API cost|API 費用
Snapshot run|測試時間
Latency excludes browser and network. Citation checks match expected source URLs and scope. Interpretation quality and novel wording require separate assessment.|回應時間不包括瀏覽器及網絡延遲。引用核對涵蓋預期網址及範圍。解讀質素及新問法須另行評估。
Review IDs|待審閱編號
No automated failures|自動測試全部通過
Limitations|限制
Suggested segment|建議細分類別
AI-selected lens|AI 選取的分析角度
AI text for review|AI 生成內容，待審閱
AI wording withheld. Showing a standard review step.|未採用 AI 文字，現顯示標準覆核建議。
payment mode|支付方式
business day|營業日
merchant sector|商戶行業
billing cycle|賬單周期
purchase type|購物類別
bill type|賬單類別
transfer size band|轉帳金額區間
sender frequency|付款人轉帳頻率
basket size band|購物金額區間
purchase size band|消費金額區間
mandate type|授權類別
batch size|批次大小
submission day|提交日期
recipient type|收款人類別
Check processing cost per payment before relying on turnover growth to cover extra activity.|評估交易總額增長能否抵銷額外交易成本前，先核對每宗處理成本。
Check whether large payments are concentrated among repeat senders before attributing value to broader adoption.|判斷交易總額是否反映使用普及前，先了解大額交易是否集中於重複付款人。
The Faster Payment System launched on 30 September 2018.|快速支付系統「轉數快」於2018年9月30日推出。
HKMA reports FPS transaction value in thousands of Hong Kong dollars. PayLens multiplies each reported amount by 1,000 to show HKD.|金管局以千港元列示轉數快交易金額。PayLens 將每個金額乘以1,000以換算為港元。
Credit card transaction totals include retail sales and cash advances.|信用卡交易總額包括零售簽帳及現金貸款。
Individual SVF figures may not add up to the published total because of rounding. Figures may also be revised later.|儲值支付工具的個別數字經四捨五入後，相加或與公布的總數略有差異。金管局其後亦可能修訂數字。
Debit card statistics cover retail sales and bill payments.|扣帳卡統計涵蓋零售購物及繳費。
Separate retail purchases from cash advances before assessing consumer spending.|分析消費開支前，請區分零售簽帳及現金貸款。
Separate retail purchases from bill payments before interpreting changes in transaction size.|分析交易金額變動前，請區分零售購物及繳費。
Compare online and point-of-sale payment sizes separately from transfers before drawing conclusions about spending.|評估消費情況前，請分別比較網上及銷售點交易金額，並剔除轉帳交易。
Review credit transfers, direct debits and batch payments separately before changing capacity assumptions.|調整處理容量的假設前，請分別檢視貸記轉帳、直接扣帳及批量支付。
Research service unavailable. Check your connection and retry.|暫時未能使用研究服務，請檢查網絡連線後再試。
I can check historical observations only. I cannot forecast payments.|只能查核歷史數據，無法預測未來支付情況。
Cards and SVF require quarters.|支付卡及儲值支付工具須按季度查詢。
Compare one payment category at a time.|每次只可比較一個支付類別。
Choose two months, two quarters or two equal calendar ranges.|請選擇兩個月份、兩個季度或兩段長度相同的期間。
Select two non-overlapping ranges of the same frequency.|請選擇兩段頻率相同且沒有重疊的期間。
Specify payment count, value, average size or a summary.|請指定交易宗數、金額、平均金額或摘要。
Include FPS, online, POS or P2P in your question.|請在問題中加入轉數快、網上消費、銷售點消費或個人對個人轉帳。
Use one period such as Q2 2026, November 2026 or latest.|請指定一個統計期，例如2026年第2季、2026年11月或最新。
The selected measures are equal.|所選指標相同。
Growth comparison|增長率比較
AI draft withheld|未顯示 AI 初稿
Read the linked HKMA definition in context. No financial calculation was requested.|請參閱連結內金管局定義的上下文。此問題不涉及金融計算。
Local generation unavailable. Showing the checked baseline brief.|本機生成服務暫時無法使用，現顯示已核對的基準簡報。
Model busy. Showing the baseline brief.|模型忙碌中，現顯示基準簡報。
No complete period is available.|沒有完整統計期。
Comparison unavailable. Please retry.|暫時無法比較，請再試。
No complete comparison is available.|沒有完整的比較數據。
Unavailable|未能提供
Market intelligence brief|市場研究簡報
Retry|重試
dictionary|數據字典
Comparison snapshot unavailable|未能讀取比較資料
Hong Kong-issued cards. Credit includes retail sales and cash advances. Debit covers retail sales and bill payments. Do not add the series because they may overlap.|香港發行的支付卡。信用卡交易包括零售簽帳及現金貸款，扣帳卡交易包括零售購物及繳費。由於交易可能重疊，兩者不可相加。
HKD|港元
HKMA|金管局
FPS|轉數快
vs|對比`.split('\n').map(line=>{
  const [key,value]=line.split('|')
  return [key.toLowerCase(),value]
}))
const phrases=new RegExp('(?<![a-z])(?:'+[...translations.keys()].sort((a,b)=>b.length-a.length)
  .map(k=>k.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&')).join('|')+')(?![a-z])','gi')
const hkMonths='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
function tr(s){
  if(!zh||!s||s.includes('https://'))return s
  if(translations.has(s.trim().toLowerCase()))return s.replace(s.trim(),translations.get(s.trim().toLowerCase()))
  return s
    .replace(/(\d+) Sept /g,'$1 Sep ')
    .replace(/Break down count and average payment size by (.+?)\. Compare each segment with its own baseline to distinguish a shift in mix from a change within segments\./g,'按$1細分交易宗數及平均金額，將各組與自身基準比較，以區分組合變動與組內變化。')
    .replace(/Establish a baseline by (.+?) before assessing growth\./g,'評估增長前，先按$1建立基準。')
    .replace(/The gap between growth rates was ([\d.]+) percentage points\./g,'增長率相差$1個百分點。')
    .replace(/(.+) had a higher (volume|value|average|growth rate) than (.+?)\./g,'$1的$2高於$3。')
    .replace(/No complete observation for (.+?)\./g,'$1未有完整數據。')
    .replace(/Available periods for (.+?) run from (.+?) to (.+?)\./g,'$1可查詢的期間由$2至$3。')
    .replace(/The required baseline (.+?) is unavailable\./g,'未有$1的基準期數據。')
    .replace(/growth rate/g,'增長率')
    .replace(/(\d+) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})/g,(_,d,m,y)=>y+'年'+(hkMonths.indexOf(m)+1)+'月'+d+'日')
    .replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})/g,(_,m,y)=>y+'年'+(hkMonths.indexOf(m)+1)+'月')
    .replace(/(\d{4}) Q([1-4])/g,'$1年第$2季')
    .replace(/\b\d{4}-(?:Q[1-4]|\d\d)\b(?!-)/g,zhDate)
    .replace(/(\d+) revised figures across (\d+) observations/g,'$2筆紀錄中有$1項數字經修訂')
    .replace(/(\d+) (months?|quarters?|queries|questions)\b/g,(_,n,k)=>n+({queries:'項查詢',questions:'條問題'}[k]||(k.startsWith('m')?'個月':'季')))
    .replace(/^(\d+)([QMY])$/,(_,n,k)=>n+({Q:'季',M:'月',Y:'年'}[k]))
    .replace(/Local RAG displayed (\d+) generated drafts and withheld (\d+). Unavailable responses · (\d+)./g,'本機 RAG 顯示了$1份生成初稿，另有$2份未予顯示。未能回應共$3次。')
    .replace(/Within top (\d+)/g,'首$1項內')
    .replace(/(\d[\d,.]*) payments/g,'$1宗')
    .replace(/HK\$ ?([\d,.]*\d(?:萬億|萬|億)?)/g,'$1港元')
    .replace(/These transactions describe payment activity. A customer can make multiple payments./g,'交易宗數反映支付活動，同一名客戶可進行多宗交易。')
    .replace(/This is a count-weighted mean. It cannot establish the median payment size./g,'此為按宗數加權的平均值，無法據此推算交易金額中位數。')
    .replace(/The selected measure (rose|fell|was unchanged) relative to the baseline. These figures cannot establish why./g,(_,v)=>'所選指標較基準期'+({rose:'上升',fell:'下跌','was unchanged':'持平'}[v])+'。數據無法確定成因。')
    .replace(/No (quarter-on-quarter|year-on-year) comparison is available for this period./g,(_,v)=>'此期間沒有可供'+(v.startsWith('q')?'按季':'按年')+'比較的數據。')
    .replace(/Compared with (.+?), payment count (.+?) and total value (.+?)\. Average payment size (.+?)\.(?= |$)/g,'與$1比較，交易宗數$2，交易總額$3，平均每宗金額$4。')
    .replace(/\brose /g,'上升').replace(/\bfell /g,'下跌').replace(/was unchanged/g,'持平').replace(/less than /g,'不足')
    .replace(/(.+) accounted for ([\d.]+%) of payment count\./g,'$1佔交易總宗數的$2。')
    .replace(/Average (?:payment|size) was (.+?) for (.+?) and (.+?) for (.+?)\.$/g,'$2平均每宗交易金額為$1，$4為$3。')
    .replace(/Request a breakdown by (.+?) to test this\./g,(_,k)=>'建議按'+({'payment mode':'支付方式','transfer size band':'轉帳金額區間','billing cycle':'賬單周期','submission day':'提交日期','retail sales versus cash advances':'零售簽帳及現金貸款','retail purchases versus bill payments':'零售購物及繳費','merchant sector':'商戶行業','basket size band':'購物金額區間'}[k]||k)+'細分數據以作驗證。')
    .replace(/Turnover moved in the same direction as the total in (\d+) of (\d+) matched periods\./g,'在$2組對應期間中，有$1組的交易金額與整體變動方向一致。')
    .replace(/Across (\d+) versus (\d+) days, transactions per calendar day changed by (.+?%)\./g,'兩段期間分別有$1日及$2日，平均每日交易宗數變動為$3。')

    .replace(phrases,k=>translations.get(k.toLowerCase()))
}
function localize(node){
  if(!zh||!node)return
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){
    const child=walker.currentNode
    if(!child.data.trim()||child.parentElement.closest('.turn>h2,blockquote,[data-original],script,style'))continue
    child.data=tr(child.data)
  }
  for(const el of node.querySelectorAll('[aria-label],[title],[placeholder]')){
    for(const key of ['title','aria-label','placeholder'])if(el.hasAttribute(key))el.setAttribute(key,tr(el.getAttribute(key)))
  }
}
function initLanguage(){
  const footer=$('footer'),nav=$('nav'),enNav=nav.innerHTML
  function apply(){
    root.lang=zh?'zh-HK':'en'
    document.title='PayLens AI · '+(zh?'香港支付市場':'Hong Kong payments')
    $('#language').textContent=zh?'EN':'繁中'
    $('#language').title=zh?'Switch to English':'切換至繁體中文'
    footer.innerHTML=creditLine()
    nav.innerHTML=enNav
    nav.setAttribute('aria-label',tr('Main'))
    localize(footer)
    localize(nav)
    setTheme(root.classList.contains('dark'))
  }
  apply()
  $('#language').onclick=()=>{
    zh=!zh
    localStorage.paylensLanguage=zh?'zh-HK':'en'
    apply()
    render(true)
  }
}
function zhBridge(t){
  const amount=n=>(n<0?'−':n>0?'+':'')+zhCompact(Math.abs(n))+'港元'
  return '按上期平均金額計算，宗數變動的影響為'+amount(t.count_effect)+'。按本期宗數計算，平均金額變動的影響為'+amount(t.size_effect)+'。交易總額淨變動為'+amount(t.net)+'。'
}
const zhChannels={
  'fps':'轉數快','fps credit transfers':'轉數快即時貸記轉帳','fps direct debits':'轉數快直接扣帳',
  'fps batch payments':'轉數快批量支付','credit cards':'信用卡','debit cards':'扣帳卡',
  'svf online':'儲值支付工具網上消費','svf online spending':'儲值支付工具網上消費',
  'svf pos':'儲值支付工具銷售點消費','svf point of sale':'儲值支付工具銷售點消費',
  'svf p2p':'儲值支付工具個人對個人轉帳','svf p2p transfers':'儲值支付工具個人對個人轉帳'
}
function zhQuestion(q){
  const match=q.match(/^What was the (average payment|transaction volume|transaction value)(?: (YOY|QOQ))? for (.+?) in (.+)\?$/i)
  if(match){
    const [,metric,change,series,period]=match
    const when=/^\d{4}-(?:Q[1-4]|\d\d)$/.test(period)?zhDate(period):tr(period)
    const measure={'average payment':'平均每宗交易金額','transaction volume':'交易宗數','transaction value':'交易總額'}[metric.toLowerCase()]
    const growth=change?({YOY:'按年變動率',QOQ:'按季變動率'})[change.toUpperCase()]:''
    return when+(zhChannels[series.toLowerCase()]||tr(series))+'的'+measure+growth+'是多少？'
  }
  return tr(q
    .replace(/^Summarise (.+?) in (.+)$/,(_,c,p)=>'概述'+tr(p)+(zhChannels[c.toLowerCase()]||tr(c))+'的交易情況')
    .replace(/^Show (QoQ|YoY) volume growth for (.+?) in (.+)$/,(_,g,c,p)=>tr(p)+(zhChannels[c.toLowerCase()]||tr(c))+'的交易宗數'+(g==='QoQ'?'按季':'按年')+'變動率是多少？')
    .replace(/^Compare (.+?) over the last (.+)$/,(_,c,p)=>'比較'+(zhChannels[c.toLowerCase()]||tr(c))+'最近'+tr(p)+'的交易')
    .replace('And YoY?','按年呢？').replace('What about the previous quarter?','上一季呢？').replace('What about the previous month?','上一個月呢？')
    .replace('What changed in the SVF withdrawal classification?','儲值支付工具的提款分類有何改變？').replace('When was FPS launched?','轉數快何時推出？'))
}
function zhEvidence(r){
  return r.evidence.map(line=>{
    if(!line.startsWith('The largest absolute change'))return line
    const pairs=r.current.points.map((p,i)=>[p,r.earlier.points[i]])
    const diff=([a,b])=>a.value-b.value
    const pair=pairs.sort((a,b)=>Math.abs(diff(b))-Math.abs(diff(a)))[0]
    return date(pair[0].period)+'與'+date(pair[1].period)+'相比的變動幅度最大，'+(diff(pair)>0?'增加':'減少')+compact(Math.abs(diff(pair)))+'港元。'
  }).join('')
}

function zhMessage(r){
  const message=tr(r.message)
  if(!/[a-z]{4}/i.test(message))return message
  const hints={
    missing:'所選期間沒有完整數據，請在統計期選單確認可查詢的日期。',
    baseline:'缺少合適的基準期，無法計算增長率。請選擇較後的統計期。',
    forecast:'只能核對已公布的歷史數據，無法預測未來交易。',
    ambiguous:'請列明支付類別、統計期及指標。例如「2026年第2季信用卡交易總額」。',
    unsupported:'目前只支援轉數快、儲值支付工具及支付卡的交易數據和相關定義。'
  }
  if(/require a quarter|require quarters/i.test(r.message))return '支付卡、儲值支付工具及按季變動須以季度查詢，例如「2026年第2季」。'
  if(/overlap/i.test(r.message))return '兩類交易可能重疊，不宜直接相加。請分開查詢各類別。'
  return hints[r.reason]||'暫時無法核對答案，請稍後再試。'
}
