'use strict';

const Tower = (() => {
  const TODAY = '2026-11-30';
  const FIRST_DAY = '2026-10-19';
  const DAY = 86_400_000;
  const formatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const num = new Intl.NumberFormat('en-IN');
  const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const owners = ['Aditi Rao', 'Dev Mehta', 'Kavya Nair', 'Nikhil Shah', 'Priya Menon', 'Rohan Joshi'];
  const states = ['Delhi', 'Karnataka', 'Maharashtra'];
  const dealers = ['Capital Prestige', 'Garden City Motors', 'Western Star Motors', 'Harbour Auto', 'No dealer assigned'];
  const routes = ['Same state', 'Interstate', 'Special number', 'Corporate charge'];
  const stages = {
    application: 'Application pending', allocation: 'Number pending', verification: 'Financier verification',
    correction: 'Correction required', applicability: 'Date or applicability review', preparing: 'Preparing filing',
    submission: 'Awaiting filing or payment', resubmission: 'Correction or resubmission', certificate: 'CHG-2 awaiting verification',
    closed: 'Verified closed', excluded: 'Excluded',
  };
  const reasons = {
    RC: [
      ['customer-docs', 'Customer documents incomplete', 310, 'application', 'Customer', 'Request the missing documents in one message.'],
      ['special', 'Special-number allocation pending', 180, 'allocation', 'Registration authority', 'Check the auction and temporary registration expiry.'],
      ['authority', 'Authority processing or query', 270, 'allocation', 'Registration authority', 'Confirm whether the authority requires a response.'],
      ['interstate', 'Interstate hand-off unconfirmed', 220, 'application', 'Dealer registration team', 'Confirm who is applying and get an acknowledgement.'],
      ['no-proof', 'Usable financier evidence unavailable', 290, 'verification', 'Evidence review', 'Check an approved evidence route and set the next review.'],
      ['lookup', 'Lookup unavailable or failed', 170, 'verification', 'Registry feed', 'Record the failed check and use an approved fallback.'],
      ['mismatch', 'Financier entry mismatch', 270, 'correction', 'Dealer registration team', 'Confirm the mismatch and request a correction.'],
      ['rc-unknown', 'Other or under investigation', 140, 'application', 'Operations', 'Confirm the stage and identify the primary blocker.'],
      ['rc-ready', 'Proof verified, closure pending', 0, 'verification', 'Evidence review', 'Review and close the obligation.'],
    ],
    ROC: [
      ['signatures', 'Signatures or digital signatures pending', 28, 'preparing', 'Corporate filer', 'Check signer availability and digital signature validity.'],
      ['charge-date', 'Charge date or applicability unresolved', 15, 'applicability', 'Legal', 'Review the signed instrument and confirm the charge date.'],
      ['asset', 'Asset details mismatch or resubmission', 18, 'resubmission', 'Corporate filer', 'Align the asset description and respond to the query.'],
      ['payment', 'Filing or payment confirmation missing', 9, 'submission', 'Corporate filer', 'Check the filing reference and payment evidence.'],
      ['chg2', 'Filing complete, CHG-2 unverified', 37, 'certificate', 'Evidence review', 'Retrieve CHG-2 and match the company and instrument.'],
      ['roc-unknown', 'Other or under investigation', 8, 'preparing', 'Operations', 'Confirm the blocker and schedule the next review.'],
      ['roc-ready', 'Certificate verified, closure pending', 0, 'certificate', 'Evidence review', 'Review and close the obligation.'],
    ],
  };
  const reasonMap = Object.fromEntries(Object.values(reasons).flat().map(entry => [entry[0], entry]));
  const forms = {
    RC: { source: 'Simulated registry', proof: 'Verified active financier match', alternative: 'DigiLocker document' },
    ROC: { source: 'Simulated filing check', proof: 'Verified CHG-2 match', alternative: 'Approved certificate copy' },
  };
  const outcomes = ['unreviewed', 'verified', 'alias', 'mismatch', 'blank', 'unavailable'];
  const outcomeLabel = { unreviewed: 'Evidence under review', verified: 'Verified match', alias: 'Suspected financier alias', mismatch: 'Confirmed discrepancy', blank: 'Required field blank', unavailable: 'Lookup unavailable' };
  const thresholds = { application: 5, allocation: 8, verification: 4, correction: 6, preparing: 7, submission: 4, resubmission: 8 };
  const baseline = { RC: 12500, ROC: 620 };
  const metricsSources = [
    { id: 'loan', name: 'Loan and obligation register', last: '30 Nov 2026 · 09:00 IST' },
    { id: 'dealer', name: 'Dealer updates', last: '30 Nov 2026 · 08:50 IST' },
    { id: 'registry', name: 'Vehicle registry lookup', last: '30 Nov 2026 · 08:46 IST' },
    { id: 'filing', name: 'Corporate filing check', last: '30 Nov 2026 · 08:42 IST' },
    { id: 'documents', name: 'DigiLocker evidence', last: '30 Nov 2026 · 08:35 IST' },
  ];
  const add = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
  const span = (later, earlier) => later && earlier ? Math.round((Date.parse(later) - Date.parse(earlier)) / DAY) : null;
  const fmt = date => date ? formatter.format(new Date(date)) : 'Unknown';
  const median = values => percentile(values, .5);
  function percentile(values, pct) {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const index = (sorted.length - 1) * pct;
    const lower = Math.floor(index);
    return Math.round(sorted[lower] + (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower));
  }
  const inPeriod = (date, start, end) => !!date && start <= date && date <= end;
  const age = (c, asOf) => span(c.closure && c.closure <= asOf ? c.closure : asOf, c.opened);
  const ageKey = days => days <= 30 ? '0–30 days' : days <= 60 ? '31–60 days' : 'Over 60 days';

  function demoAge(stream, n) {
    const order = stream === 'RC' ? (n * 73) % 1850 : (n * 37) % 115;
    const young = stream === 'RC' ? 1130 : 61;
    const middle = stream === 'RC' ? 410 : 31;
    if (order < young) return order % 31;
    if (order < young + middle) return 31 + order % 30;
    return 61 + order % 79;
  }
  function identifier(stream, n) {
    const swaps = stream === 'RC' ? { 27: 1441, 1441: 27, 44: 311, 311: 44 } : { 52: 71, 71: 52 };
    return stream + '-' + String(swaps[n] || n).padStart(3, '0');
  }
  function initialCase(stream, n, config) {
    const [key, , , stage, waitingOn, action] = config;
    const id = identifier(stream, n);
    const days = demoAge(stream, n);
    const opened = add(TODAY, -days);
    const stageSince = add(TODAY, -Math.min(days, 1 + n % 28));
    const state = states[n % states.length];
    const dealer = stream === 'ROC' && n % 3 === 0 ? dealers[4] : dealers[n % 4];
    const route = stream === 'ROC' ? routes[3] : key === 'special' ? routes[2] : key === 'interstate' ? routes[1] : routes[n % 12 === 0 ? 1 : 0];
    const owner = key.endsWith('unknown') && n % 4 === 0 ? '' : owners[n % owners.length];
    const afterNumber = ['verification', 'correction'].includes(stage);
    const submitted = stream === 'RC' && (afterNumber || stage === 'allocation') ? add(stageSince, -Math.min(span(stageSince, opened), 3)) : null;
    const numberDate = afterNumber ? stageSince : null;
    const fileCompleted = stage === 'certificate' ? stageSince : null;
    const chargeDate = stream === 'ROC' && key !== 'charge-date' ? add(opened, -1 - n % 6) : null;
    const ordinaryDue = chargeDate ? add(chargeDate, 30) : null;
    const milestone = stream === 'ROC' && stage !== 'certificate' ? ordinaryDue : stream === 'RC' && (stage === 'application' || key === 'special') && n % 6 !== 0 ? add(stageSince, n % 14 + 1) : null;
    const internal = stream === 'RC' && !!milestone && key !== 'special';
    const evidence = key === 'mismatch' ? 'mismatch' : key === 'lookup' ? 'unavailable' : n % 7 === 0 ? 'blank' : 'unreviewed';
    const companyNames = ['Aster Engineering', 'Stonewell Logistics', 'Juniper Mobility', 'Cedarway Services', 'Summitfield Foods'];
    const hasPromise = stream === 'RC' && n % 5 === 0;
    return {
      id, stream, stage, opened, stageSince, reason: key, reasonSince: stageSince,
      facility: 'VF-' + (stream === 'RC' ? 200000 + n : 300000 + n), balance: 1400000 + n % 37 * 210000,
      company: stream === 'ROC' || n % 9 === 0 ? companyNames[n % 5] : 'Retail customer ' + String(n).padStart(4, '0'),
      vehicle: stream === 'RC' ? 'VIN ••• ' + String(7000 + n) : null,
      instrument: stream === 'ROC' ? 'INST-' + (4700 + n) : null,
      state, dealer, route, waitingOn, owner, action, actionDue: add(TODAY, n % 10 - 2),
      status: 'open', closure: null, excludedAt: null,
      chargeDate, ordinaryDue, legalNext: null, milestone, deadlineType: stream === 'ROC' ? 'Ordinary ROC filing' : key === 'special' ? 'Temporary registration expiry' : 'Internal RC checkpoint',
      deadlineConfirmed: !!milestone && n % 9 === 0, applicability: key === 'charge-date' ? 'Under review' : 'Applicable in demo',
      payment: fileCompleted, fileCompleted, fileReference: fileCompleted || stage === 'submission' || stage === 'resubmission' ? 'SRN-DEMO-' + (1000 + n) : null,
      certificateReceived: fileCompleted && n % 3 === 0 ? add(fileCompleted, Math.min(span(TODAY, fileCompleted), 1)) : null,
      disbursement: stream === 'RC' ? opened : null, invoice: stream === 'RC' ? add(opened, -2) : null, delivery: stream === 'RC' ? opened : null,
      submitted, numberDate, cardReceived: afterNumber && n % 4 === 0 ? add(numberDate, Math.min(span(TODAY, numberDate), 6)) : null,
      evidence, evidenceSource: evidence === 'unreviewed' ? '' : forms[stream].source, evidenceDate: evidence === 'unreviewed' ? null : stageSince,
      observed: key === 'mismatch' ? 'Different financier recorded' : '', evidenceReviewer: '',
      promised: hasPromise ? add(TODAY, n % 9 - 3) : null, sent: null, draft: '',
      history: [], auditChecked: false, unsupported: false,
      requestCount: hasPromise ? n % 4 : 0, internal,
    };
  }
  function seed() {
    const records = [];
    for (const stream of ['RC', 'ROC']) {
      let n = 0;
      for (const config of reasons[stream]) {
        for (let count = 0; count < config[2]; count += 1) records.push(initialCase(stream, ++n, config));
      }
    }
    const get = id => records.find(record => record.id === id);
    Object.assign(get('ROC-014'), {
      chargeDate: '2026-11-05', ordinaryDue: '2026-12-05', milestone: '2026-12-05',
      owner: 'Priya Menon', actionDue: TODAY, deadlineConfirmed: false,
    });
    Object.assign(get('ROC-031'), { owner: 'Kavya Nair', actionDue: add(TODAY, 1) });
    Object.assign(get('ROC-052'), {
      chargeDate: '2026-11-02', ordinaryDue: '2026-12-02', fileCompleted: '2026-11-23', payment: '2026-11-23',
      certificateReceived: '2026-11-26', milestone: null, facility: 'VF-FLEET-01', balance: 12800000, company: 'Stonewell Logistics',
    });
    Object.assign(get('RC-027'), { facility: 'VF-FLEET-01', balance: 12800000, company: 'Stonewell Logistics', owner: 'Aditi Rao', actionDue: TODAY });
    Object.assign(get('RC-044'), { milestone: '2026-12-04', actionDue: '2026-12-01', promised: '2026-12-01', owner: 'Dev Mehta' });
    for (let n = 1; n <= 168; n += 1) {
      const stream = n % 5 === 0 ? 'ROC' : 'RC';
      const c = initialCase(stream, n, stream === 'ROC' ? reasons.ROC[4] : reasons.RC[4]);
      const id = stream + '-H' + String(n).padStart(3, '0');
      const ended = add(TODAY, -(n * 7 + n % 12) % 42);
      const opened = add(ended, -(12 + n % 39));
      const excluded = n % 21 === 0;
      const priorReopen = !excluded && n % 17 === 0;
      const late = n % 4 === 0;
      Object.assign(c, {
        id, facility: 'VF-H' + String(n).padStart(3, '0'), opened,
        stageSince: opened, reasonSince: opened, actionDue: ended,
        status: excluded ? 'excluded' : 'closed',
        stage: excluded ? 'excluded' : 'closed', excludedAt: excluded ? ended : null, closure: excluded ? null : ended,
        milestone: null, chargeDate: stream === 'ROC' ? opened : null,
        ordinaryDue: stream === 'ROC' ? add(opened, 30) : null,
        fileCompleted: stream === 'ROC' && !excluded ? late ? add(ended, -1) : add(opened, Math.min(23, span(ended, opened) - 1)) : null,
        disbursement: stream === 'RC' ? opened : null, invoice: stream === 'RC' ? add(opened, -2) : null,
        submitted: stream === 'RC' ? add(opened, 2) : null, numberDate: stream === 'RC' ? add(opened, 8 + n % 5) : null,
        certificateReceived: stream === 'ROC' && !excluded ? ended : null,
        evidence: excluded ? 'unreviewed' : 'verified', evidenceDate: excluded ? null : ended,
        evidenceSource: excluded ? '' : forms[stream].source, evidenceReviewer: excluded ? '' : 'Kavya Nair',
        auditChecked: !excluded && n % 3 === 0, unsupported: !excluded && n === 81,
        promised: n % 3 === 0 ? add(ended, -2) : null,
        sent: n % 3 === 0 && n % 11 !== 0 ? add(ended, n % 7 === 0 ? -1 : -3) : null,
        requestCount: n % 4,
        history: [
          ...(priorReopen ? [
            { date: add(ended, -4), type: 'close', text: 'Verified closure recorded.', actor: 'Evidence reviewer' },
            { date: add(ended, -2), type: 'reopen', text: 'Reopened for an evidence check.', actor: 'Evidence reviewer' },
          ] : []),
          { date: ended, type: excluded ? 'exclude' : 'close', text: excluded ? 'Approved out-of-scope exclusion.' : 'Verified closure recorded.', actor: 'Evidence reviewer' },
        ],
      });
      c.payment = c.fileCompleted;
      if (n >= 161 && n <= 164) Object.assign(c, { facility: 'VF-FLEET-01', balance: 12800000, company: 'Stonewell Logistics' });
      records.push(c);
    }
    return records;
  }

  function events(c) {
    return [{ date: c.opened, type: 'new', actor: 'Loan register', text: 'Obligation opened.' }, ...c.history];
  }
  function statusAt(c, asOf) {
    let status = c.opened <= asOf ? 'open' : 'future';
    for (const e of c.history) {
      if (e.date > asOf) continue;
      if (e.type === 'close') status = 'closed';
      if (e.type === 'exclude') status = 'excluded';
      if (e.type === 'reopen' || e.type === 'reinstate') status = 'open';
    }
    return status;
  }
  function deadlineState(c, asOf) {
    if (c.stream === 'ROC' && c.ordinaryDue && c.fileCompleted && c.fileCompleted <= asOf) {
      if (c.fileCompleted > c.ordinaryDue) return 'missed';
      if (!c.legalNext || c.stage === 'certificate') return 'complete';
    }
    if (c.stream === 'ROC' && c.ordinaryDue && c.ordinaryDue < asOf && c.deadlineConfirmed && (!c.fileCompleted || c.fileCompleted > asOf)) return 'missed';
    const date = c.legalNext || c.milestone;
    if (!date) return c.stream === 'ROC' && !c.chargeDate ? 'unknown' : 'none';
    const remaining = span(date, asOf);
    if (remaining < 0) return c.deadlineConfirmed ? 'missed' : 'unknown';
    return remaining <= 7 ? 'due' : 'upcoming';
  }
  function urgency(c, asOf) {
    if (c.status !== 'open') return { key: 'grey', label: c.status === 'closed' ? 'Verified closed' : 'Excluded', detail: 'No open action', score: 6, slack: null };
    const date = c.legalNext || c.milestone;
    const remaining = span(date, asOf);
    const time = thresholds[c.stage] ?? null;
    const slack = remaining === null || time === null ? null : remaining - time;
    const status = deadlineState(c, asOf);
    if (c.evidence === 'mismatch') return { key: 'red', label: 'Critical', detail: 'Approved evidence conflicts with the case record', score: 0, slack };
    if (status === 'missed') return { key: 'red', label: 'Critical', detail: 'Confirmed missed milestone', score: 0, slack };
    if (status === 'unknown') return { key: 'grey', label: 'Unknown', detail: remaining !== null ? 'Deadline passed · completion unconfirmed' : 'Confirm charge creation date or applicability', score: 3, slack: null };
    if (slack !== null) {
      const detail = remaining + ' days left · ' + time + ' days needed (demo benchmark) · ' + slack + ' days slack';
      if (slack <= 0) return { key: 'red', label: 'Critical', detail, score: 1, slack };
      if (slack <= 7) return { key: 'amber', label: 'At risk', detail, score: 2, slack };
      return { key: 'green', label: 'On track', detail, score: 4, slack };
    }
    if (date) return { key: 'grey', label: 'Unknown', detail: remaining + ' days left · no comparable completion benchmark', score: 3, slack: null };
    if (c.actionDue && c.actionDue < asOf) return { key: 'amber', label: 'At risk', detail: 'Next action is overdue', score: 2, slack: null };
    return { key: 'grey', label: 'Scheduled', detail: 'Follow-up scheduled · no active deadline', score: 5, slack: null };
  }
  function snapshot(c, date, patch) {
    if (date === TODAY) return patch ? { ...c, ...patch } : c;
    const status = statusAt(c, date);
    const copy = { ...c, status };
    for (const key of ['closure', 'excludedAt', 'fileCompleted', 'payment', 'certificateReceived', 'submitted', 'numberDate', 'cardReceived', 'sent', 'evidenceDate']) {
      if (c[key] && c[key] > date) copy[key] = null;
    }
    if (!copy.evidenceDate) { copy.evidence = 'unreviewed'; copy.evidenceSource = ''; copy.observed = ''; }
    if (c.stageSince > date || (c.status !== 'open' && status === 'open')) {
      copy.stage = c.stream === 'RC' ? 'application' : 'preparing';
      copy.reason = c.stream === 'RC' ? 'rc-unknown' : 'roc-unknown';
      copy.stageSince = c.opened;
      copy.reasonSince = c.opened;
    }
    return copy;
  }
  return { TODAY, FIRST_DAY, add, span, fmt, num, money, median, percentile, owners, states, dealers, routes, stages, reasons, reasonMap, forms, outcomes, outcomeLabel, baseline, metricsSources, inPeriod, age, ageKey, seed, events, statusAt, deadlineState, urgency, snapshot };
})();
