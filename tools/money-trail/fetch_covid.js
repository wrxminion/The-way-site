// D319 (Dec 2026): pulls the CDC numbers for the COVID and flu tracker (?view=covid).
// Run in a browser tab that is open on https://data.cdc.gov (paste into the console, or run it through a browser tool).
// It only reads public CDC open data (Socrata) and returns one JSON object. Save that object as
// tools/money-trail/covid_cdc.json, then run: python3 tools/money-trail/build_covid.py
// The cloud build machine cannot reach data.cdc.gov (proxy blocks it), so this step runs on a home computer.
(async () => {
  'use strict';
  const B = 'https://data.cdc.gov/resource/';
  const q = async (id, p) => { const r = await fetch(B + id + '.json?' + p); if (!r.ok) throw new Error(id + ' HTTP ' + r.status); return r.json(); };
  const meta = async id => { const r = await fetch('https://data.cdc.gov/api/views/' + id + '.json'); const j = await r.json(); return [id, j.name, j.rowsUpdatedAt ? new Date(j.rowsUpdatedAt * 1000).toISOString().slice(0, 10) : null]; };
  const IDS = ['ua7e-t2fy', 'seuz-s2cv', 'vutn-jzwm', 'r8kw-7aab', '4bc2-bbpq', 'atcp-73re', 'jr58-6ysp', '5c6r-xi2t'];
  const out = { fetched: new Date().toISOString(), datasets: await Promise.all(IDS.map(meta)) };
  // 1. New hospital admissions, whole country, every week (NHSN).
  out.hosp = (await q('ua7e-t2fy', "$select=weekendingdate,totalconfc19newadm,totalconfflunewadm,totalconfrsvnewadm,totalconfc19newadmper100k,totalconfflunewadmper100k,totalconfrsvnewadmper100k&$where=jurisdiction='USA'&$order=weekendingdate&$limit=5000"))
    .map(r => [r.weekendingdate.slice(0, 10), +r.totalconfc19newadm, +r.totalconfflunewadm, +r.totalconfrsvnewadm, +r.totalconfc19newadmper100k, +r.totalconfflunewadmper100k, +r.totalconfrsvnewadmper100k]);
  // 2. Share of lab tests that come back positive (NREVSS), national.
  out.pos = (await q('seuz-s2cv', '$order=week_end&$limit=5000')).map(r => [r.week_end.slice(0, 10), r.pathogen, +r.percent_test_positivity]);
  // 3. Share of emergency room visits for each illness (NSSP), national.
  out.ed = (await q('vutn-jzwm', "$where=geography='United States'&$order=week_end&$limit=5000")).map(r => [r.week_end.slice(0, 10), r.pathogen, +r.percent_visits]);
  // 4. Deaths by week (NCHS provisional death certificates), national.
  out.deaths = (await q('r8kw-7aab', "$select=week_ending_date,covid_19_deaths,influenza_deaths,total_deaths,data_as_of&$where=state='United States' AND `group`='By Week'&$order=week_ending_date&$limit=5000"))
    .map(r => [r.week_ending_date.slice(0, 10), r.covid_19_deaths == null ? null : +r.covid_19_deaths, r.influenza_deaths == null ? null : +r.influenza_deaths, +r.total_deaths]);
  out.deaths_as_of = (await q('r8kw-7aab', '$select=max(data_as_of)'))[0].max_data_as_of;
  // 5. Percent of all deaths from COVID, flu and RSV (NCHS), national.
  out.pctdeaths = (await q('4bc2-bbpq', '$order=week_end&$limit=5000')).map(r => [r.week_end.slice(0, 10), r.pathogen, +r.percent_deaths]);
  // 6. Wastewater: how many sewer sites sit at each level, every week since July 2025 (NWSS).
  out.ww = (await q('atcp-73re', "$select=week_end,pathogen_target,site_wval_category,count(*)&$where=week_end>='2025-07-01'&$group=week_end,pathogen_target,site_wval_category&$order=week_end&$limit=50000"))
    .map(r => [r.week_end.slice(0, 10), r.pathogen_target, r.site_wval_category, +r.count]);
  // 7. Variant shares, whole country, every estimate since October 2025 (CDC genomic surveillance).
  out.variants = (await q('jr58-6ysp', "$where=usa_or_hhsregion='USA' AND week_ending>='2025-10-01'&$order=week_ending&$limit=50000"))
    .map(r => [r.week_ending.slice(0, 10), r.creation_date.slice(0, 10), r.modeltype, r.time_interval, r.variant, +r.share, +r.share_lo, +r.share_hi]);
  // 8. Who has had this season's shots (National Immunization Survey), adults, national.
  out.vax = (await q('5c6r-xi2t', "$select=vaccine,demographic_name,week_ending,nd_weekly_estimate,ci_half_width_95pct&$where=geographic_level='National' AND demographic_level='Overall' AND indicator_label='Up-to-date'&$order=week_ending&$limit=5000"))
    .map(r => [r.vaccine, r.demographic_name, r.week_ending.slice(0, 10), +r.nd_weekly_estimate, +r.ci_half_width_95pct]);
  out.vax_last = (await q('ksfb-ug5d', "$select=covid_season,demographic_name,max(estimate)&$where=geographic_level='National' AND indicator_label='Up-to-date' AND demographic_name in('18+ years','65+ years')&$group=covid_season,demographic_name&$limit=100"))
    .map(r => [r.covid_season, r.demographic_name, +r.max_estimate]);
  window.__covid = out;
  return JSON.stringify(out).length;
})();
