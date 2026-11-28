// How the Contracts tracker data was fetched (D301, Nov 28 2026). The cloud machine that builds this site cannot reach .gov
// hosts, so these steps were run in a browser tab and saved as JSON next to this file. No key or sign-in is needed for any of it.
// build_contracts.py reads the saved files.
//
// 1. contracts_usaspending.json: run in a tab open on https://api.usaspending.gov/ (same origin, public API, no key).
const P = async (u, b) => (await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
const FY = { fy25: { start_date: '2024-10-01', end_date: '2025-09-30' }, fy26: { start_date: '2025-10-01', end_date: '2026-09-30' },
  fy27: { start_date: '2026-10-01', end_date: '2026-11-27' } };            // fiscal year 2027 to the day before the fetch
const ICE = [{ type: 'awarding', tier: 'subtier', name: 'U.S. Immigration and Customs Enforcement' }];
const CONTRACTS = ['A', 'B', 'C', 'D'], GRANTS = ['02', '03', '04', '05'];
async function fetchAll() {
  const U = {};
  for (const [k, tp] of Object.entries(FY)) {
    // ICE contract obligations by recipient (top 200) and ICE's own total, then the same for grants
    const r = [];
    for (const page of [1, 2]) r.push(...(await P('/api/v2/search/spending_by_category/recipient/', { filters: { time_period: [tp], agencies: ICE, award_type_codes: CONTRACTS }, limit: 100, page })).results);
    U['ice_' + k] = r;
    U['icetot_' + k] = (await P('/api/v2/search/spending_by_category/awarding_subagency/', { filters: { time_period: [tp], agencies: ICE, award_type_codes: CONTRACTS }, limit: 10 })).results;
    U['icegrant_' + k] = (await P('/api/v2/search/spending_by_category/awarding_subagency/', { filters: { time_period: [tp], agencies: ICE, award_type_codes: GRANTS }, limit: 10 })).results;
  }
  // the 400 largest ICE contract awards with money in these years
  U.ice_awards = [];
  for (const page of [1, 2, 3, 4]) U.ice_awards.push(...(await P('/api/v2/search/spending_by_award/', { filters: { time_period: [FY.fy25, FY.fy26, FY.fy27], agencies: ICE, award_type_codes: CONTRACTS },
    fields: ['Award ID', 'Recipient Name', 'Award Amount', 'Total Outlays', 'Description', 'Start Date', 'End Date', 'Contract Award Type', 'generated_internal_id', 'recipient_id', 'Awarding Sub Agency', 'NAICS', 'PSC'],
    sort: 'Award Amount', order: 'desc', limit: 100, page })).results);
  // the 100 largest federal contractors (every agency) in fiscal years 2025 and 2026
  U.all = {};
  for (const k of ['fy25', 'fy26']) U.all['contracts_' + k] = (await P('/api/v2/search/spending_by_category/recipient/', { filters: { time_period: [FY[k]], award_type_codes: CONTRACTS }, limit: 100 })).results;
  // each recipient's parent company as listed (kept for reference; build_contracts.py does not use it to join companies)
  U.recip = {};
  const ids = new Set([].concat(U.ice_fy25, U.ice_fy26, U.ice_fy27, U.all.contracts_fy25, U.all.contracts_fy26).map(r => r.recipient_id).filter(Boolean));
  for (const id of ids) {
    try { const x = await (await fetch('/api/v2/recipient/' + id + '/?year=all', { signal: AbortSignal.timeout(15000) })).json();
      U.recip[id] = [x.name, x.name, x.parent_name, x.parent_uei, x.parent_id, x.recipient_level, x.location && x.location.state_code];
    } catch (e) { U.recip[id] = ['ERR ' + e.name]; }
  }
  U.fy27_end = FY.fy27.end_date;
  return U;
}
//
// 2. contracts_fec.json: the FEC 2025-2026 bulk files (https://www.fec.gov/data/browse-data/?tab=bulk-data), read in a tab
//    open on the FEC's file host (www.fec.gov/files/bulk-downloads/2026/ redirects there): cm26.zip (committee master),
//    webk26.zip (PAC and party totals), pas226.zip (contributions from committees to candidates; only type 24K is added up)
//    and cn26.zip (candidate master). Each ZIP was opened in the page with DecompressionStream('deflate-raw'), and only the
//    rows for the company PACs named in build_contracts.py were kept. The field list is in the file's "note".
//
// 3. lobbying_export.json is the Lobbying tracker's file (fetch_lobbying.py), used as is.
