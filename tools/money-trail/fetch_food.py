"""D308 food tracker: fetch the official food price and recall data that build_food.py reads.
Stdlib only. Run on a home computer (the cloud cannot reach the .gov sites):  python fetch_food.py C:\\theway-work\\food
Then, from the repo root:  python tools/money-trail/build_food.py import C:\\theway-work\\food
                           python tools/money-trail/build_food.py site
Writes one JSON/HTML file per source into that folder, plus _log.txt.
Reads public pages only. No keys, no logins, no passwords. Read-only."""
import json, sys, time, os, ssl, urllib.request, urllib.parse, urllib.error

OUT = sys.argv[1] if len(sys.argv) > 1 else 'food_out'
os.makedirs(OUT, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
CTX = ssl.create_default_context()
try:
    CTX.load_default_certs()  # on Windows this adds the system certificate store, for networks that inspect HTTPS
except Exception:
    pass
LOG = open(os.path.join(OUT, '_log.txt'), 'a', encoding='utf-8')
def log(*a):
    s = ' '.join(str(x) for x in a); print(s); LOG.write(s + '\n'); LOG.flush()

def get(url, data=None, headers=None, tries=3):
    h = {'User-Agent': UA, 'Accept': '*/*', 'Accept-Language': 'en-US,en;q=0.9'}
    if headers: h.update(headers)
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=h)
            with urllib.request.urlopen(req, timeout=180, context=CTX) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            log('HTTP', e.code, url)
            if e.code == 404: return None
        except Exception as e:
            log('ERR', repr(e), url)
        time.sleep(4 * (i + 1))
    return None

def save(name, body):
    if body is None: log('MISSING', name); return
    with open(os.path.join(OUT, name), 'wb') as f: f.write(body)
    log('saved', name, len(body), 'bytes')

# 1. BLS: average prices (AP) and CPI (CU), U.S. city average, monthly. No key: 25 series per call, 10 years.
AP = ['708111','709112','702111','701312','703112','706111','717311','711211','712112','710212','FS1101','701111',
      '715211','712311','714233','711311','704111','711111','712211','701322','718311','FF1101','716141',
      '703613','710411','720111','720311','702421','711415','703611','703432','704312','720221']
CU = ['SA0','SAF1','SAF11','SEFV','SAF111','SAF112','SEFJ','SAF113','SAF114','SAF115','SEFH','SEFC','SEFF','SEFP01',
      'SEFR','SAF116','SS61031','SERB01','SERB02','SEFV01','SEFV02']
ap_ids = ['APU0000' + x for x in AP]
cu_ids = ['CUUR0000' + x for x in CU]
groups = [ap_ids[i:i+25] for i in range(0, len(ap_ids), 25)] + [cu_ids[i:i+25] for i in range(0, len(cu_ids), 25)]
for n, g in enumerate(groups):
    body = json.dumps({'seriesid': g, 'startyear': '2017', 'endyear': '2026'}).encode()
    save('bls_%d.json' % n, get('https://api.bls.gov/publicAPI/v2/timeseries/data/', body, {'Content-Type': 'application/json'}))
    time.sleep(3)
# Item names, to check every series ID against the official name.
for f in ['ap/ap.item', 'ap/ap.series', 'cu/cu.item']:
    save('bls_' + f.replace('/', '_') + '.txt', get('https://download.bls.gov/pub/time.series/' + f))
    time.sleep(2)
for sid in ap_ids[:3]:
    save('bls_page_%s.html' % sid, get('https://data.bls.gov/timeseries/' + sid)); time.sleep(2)

# 2. USDA ERS Food Price Outlook (summary page and the data page, which links the CSV/XLSX files).
save('ers_summary.html', get('https://www.ers.usda.gov/data-products/food-price-outlook/summary-findings'))
save('ers_outlook.html', get('https://www.ers.usda.gov/data-products/food-price-outlook'))

# 3. openFDA food enforcement reports (FDA recalls of food, including animal food), 2017 to now.
FDA = 'https://api.fda.gov/food/enforcement.json?'
def fda(name, search, count=None, limit=None, skip=None):
    q = {'search': search}
    if count: q['count'] = count
    if limit: q['limit'] = str(limit)
    if skip: q['skip'] = str(skip)
    save(name, get(FDA + urllib.parse.urlencode(q, safe=':[]+"*')))
    time.sleep(1.5)
R = 'report_date:[20170101+TO+20261231]'
fda('fda_by_date.json', R, 'report_date')
for c in ['Class+I', 'Class+II', 'Class+III']:
    fda('fda_by_date_%s.json' % c.replace('+', ''), R + '+AND+classification:"' + c + '"', 'report_date')
TERMS = {'listeria': 'listeria', 'salmonella': 'salmonella', 'ecoli': '"coli"', 'lead': 'lead', 'aflatoxin': 'aflatoxin',
         'arsenic': 'arsenic', 'cadmium': 'cadmium', 'mercury': 'mercury', 'pfas': '(pfas+OR+pfoa+OR+pfos)',
         'botulism': '(botulism+OR+botulinum)', 'allergen': 'undeclared', 'foreign': '(foreign+OR+metal+OR+plastic+OR+glass)',
         'mold': '(mold+OR+mycotoxin+OR+vomitoxin)', 'vitamin_d': '"vitamin+D"', 'h5n1': '(h5n1+OR+"avian+influenza"+OR+"bird+flu")',
         'pentobarbital': 'pentobarbital', 'melamine': 'melamine'}
for k, t in TERMS.items():
    fda('fda_reason_%s.json' % k, R + '+AND+reason_for_recall:' + t, 'report_date')
PET = '(product_description:(dog+OR+cat+OR+pet+OR+canine+OR+feline+OR+kibble)+OR+product_type:veterinary)'
fda('fda_pet_by_date.json', R + '+AND+' + PET, 'report_date')
for s in range(0, 3000, 1000):
    fda('fda_pet_records_%d.json' % s, R + '+AND+' + PET, limit=1000, skip=s or None)
fda('fda_recent_class1.json', 'report_date:[20250101+TO+20261231]+AND+classification:"Class+I"', limit=1000)
fda('fda_recent_class1_b.json', 'report_date:[20250101+TO+20261231]+AND+classification:"Class+I"', limit=1000, skip=1000)

# 4. USDA FSIS meat, poultry and egg product recalls (all, JSON).
save('fsis_recalls.json', get('https://www.fsis.usda.gov/fsis/api/recall/v/1', headers={'Accept': 'application/json'}))

# 5. FDA pages: animal food recalls list, pet food H5N1, Closer to Zero (lead etc.), PFAS testing, Total Diet Study.
PAGES = {
  'fda_cvm_recalls.html': 'https://www.fda.gov/animal-veterinary/safety-health/recalls-withdrawals',
  'fda_recalls_all.html': 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts',
  'fda_closer_to_zero.html': 'https://www.fda.gov/food/environmental-contaminants-food/closer-zero-reducing-childhood-exposure-contaminants-foods',
  'fda_pfas_food.html': 'https://www.fda.gov/food/environmental-contaminants-food/testing-food-pfas-and-assessing-dietary-exposure',
  'fda_tds.html': 'https://www.fda.gov/food/reference-materials-food-chemical-safety/total-diet-study',
  'fda_lead_food.html': 'https://www.fda.gov/food/environmental-contaminants-food/lead-food-and-foodwares',
  'fda_aflatoxin_pet.html': 'https://www.fda.gov/animal-veterinary/outbreaks-and-advisories',
  'bls_downsizing.html': 'https://www.bls.gov/cpi/factsheets/downsizing-and-upsizing.htm',
}
for name, url in PAGES.items():
    save(name, get(url)); time.sleep(2)
# 6. FDA's public recall table (all product types, with the animal food recalls), as XLSX. Complete from March 2023.
save('fda_recalls_all.xlsx', get('https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/datatables-data?order&page&_format=xlsx'))
save('fda_cvm_recalls.xlsx', get('https://www.fda.gov/animal-veterinary/safety-health/recalls-withdrawals/datatables-data/download?order&page&_format=xlsx'))
# 7. The Economist's Big Mac index data (CC BY 4.0).
save('big-mac-full-index.csv', get('https://raw.githubusercontent.com/TheEconomist/big-mac-data/master/output-data/big-mac-full-index.csv'))
log('done')
