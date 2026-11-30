'use strict';

const {
  TODAY, FIRST_DAY, add, span, fmt, num, money, median, percentile, owners, states, dealers, routes, stages,
  reasons, reasonMap, forms, outcomeLabel, baseline, metricsSources, inPeriod, age, ageKey, seed, events,
  statusAt, deadlineState, urgency, snapshot,
} = Tower;

const STORAGE_KEY = 'mbfsi-control-tower-demo-v1';
const original = seed();
const baseById = new Map(original.map(c => [c.id, c]));
const nav = {
  overview: ['Portfolio overview', 'overview'],
  roc: ['ROC charges', 'file'],
  rc: ['RC registrations', 'vehicle'],
  queue: ['Action queue', 'queue'],
  performance: ['Performance', 'pulse'],
  health: ['Data health', 'database'],
};
const description = {
  overview: 'Monitor open registrations, corporate charges, and the work holding them up.',
  roc: 'Track filing progress, statutory timing, and charge certificate verification.',
  rc: 'Follow vehicle registrations from application to verified financier evidence.',
  queue: 'Review blockers, assign work, and record the next step for each obligation.',
  performance: 'Measure processing time, service follow-through, and proof quality.',
  health: 'Monitor source freshness, missing information, and portfolio reconciliation.',
};
const icons = {
  brand: '<path d="M3 20h18M5 16h14M7 16V9l5-5 5 5v7M10 16v-5h4v5"/>',
  overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  file: '<path d="M13 3H6a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V10z"/><path d="M13 3v7h7M8 14h8m-8 3h6"/>',
  vehicle: '<path d="m4 11 2-5h12l2 5M3 12l1-1h16l1 1v5H3zm1 5v2m16-2v2M7 14h.01M17 14h.01"/>',
  queue: '<path d="M9 6h12M9 12h12M9 18h12M3 6h2m-2 6h2m-2 6h2"/>',
  pulse: '<path d="M3 18V5m0 13h18M6 14l4-4 4 2 5-6"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 12v7c0 1.66 3.58 3 8 3s8-1.34 8-3v-7"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  alarm: '<path d="M10.5 4.5 3 18c-.5 1 .1 2 1.2 2h15.6c1.1 0 1.7-1 1.2-2L13.5 4.5a1.7 1.7 0 0 0-3 0Z"/><path d="M12 9v4m0 3h.01"/>',
  question: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.4a2.5 2.5 0 0 1 5.1.3c0 2.1-2.6 1.9-2.6 4m0 3h.01"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 8a7.1 7.1 0 0 1 11.7-2L20 9M4 15l2.8 3a7.1 7.1 0 0 0 11.7-2"/>',
  filter: '<path d="M4 7h16M7 12h10m-7 5h4"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  cross: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
};
const ages = ['0–30 days', '31–60 days', 'Over 60 days'];
const quickViews = [
  ['All open', 'open'], ['My cases', 'mine'], ['Unassigned', 'unassigned'], ['Due today', 'today'],
  ['Due in 7 days', 'due'], ['Confirmed misses', 'missed'], ['Unknown deadlines', 'unknown'],
  ['Evidence conflicts', 'conflict'], ['External waits', 'external'], ['Overdue updates', 'update'], ['Verified closures', 'closed'], ['Excluded', 'excluded'],
];
const filterNames = { stream: 'Stream', state: 'State', dealer: 'Dealer', route: 'Route', owner: 'Owner', age: 'Age', reason: 'Reason', urgent: 'Urgency', deadline: 'Deadline', stage: 'Stage', status: 'Status', quick: 'Queue', search: 'Search' };
const roleActors = { Management: 'Management reviewer', Operations: 'Aditi Rao', Reviewer: 'Kavya Nair' };
const state = {
  page: 'overview', asOf: TODAY, period: '7', periodStart: add(TODAY, -6), periodEnd: TODAY, filters: {},
  moreFilters: false, sidebarOpen: false, reasonStream: 'ROC', trendStream: 'RC',
  role: 'Operations', sort: 'priority', ascending: true, pageNumber: 1, drawer: null, caseTab: 'summary',
};
let saved = load();
let toastTimer;
let focusTrigger = null;
let confirmAction = null;
let searchTimer;

function icon(name, size = 17) {
  return '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}
function h(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function n(value) { return num.format(value); }
function pct(yes, all) { return all ? (yes * 100 / all).toFixed(1) + '%' : '—'; }
function load() {
  try {
    const entry = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { patches: entry.patches || {}, outage: !!entry.outage };
  } catch { return { patches: {}, outage: false }; }
}
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); } catch { announce('This browser blocked storage. Edits last until the page is reloaded.'); }
}
function announce(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('visible'); el.textContent = ''; }, 3600);
}
function options(values, active, placeholder) {
  return (placeholder ? '<option value="">' + h(placeholder) + '</option>' : '') + values.map(item => {
    const [value, label] = Array.isArray(item) ? item : [item, item];
    return '<option value="' + h(value) + '"' + (active === value ? ' selected' : '') + '>' + h(label) + '</option>';
  }).join('');
}
function buttons(label, action, extra = '', kind = '') {
  return '<button type="button" class="btn ' + kind + '" data-action="' + action + '" ' + extra + '>' + label + '</button>';
}
function scope() {
  return state.page === 'rc' ? 'RC' : state.page === 'roc' ? 'ROC' : '';
}
function relatedFilter(name, value) {
  return 'data-key="' + h(name) + '" data-value="' + h(value) + '"';
}
function drill(filter, value, target = 'queue') {
  return 'data-action="drill" ' + relatedFilter(filter, value) + ' data-target="' + target + '"';
}
function reasonText(key) { return reasonMap[key]?.[1] || 'Under investigation'; }
function drawerActive() { return document.getElementById('case-dialog').open; }
function canEdit() { return state.role !== 'Management' && state.asOf === TODAY; }
function canVerify() { return state.role === 'Reviewer' && state.asOf === TODAY; }
function getCurrent(id) { const c = baseById.get(id); return c ? snapshot(c, state.asOf, saved.patches[id]) : null; }
function allAt(date = state.asOf) {
  return original.filter(c => c.opened <= date).map(c => snapshot(c, date, saved.patches[c.id]));
}
function range() {
  const end = state.period === 'custom' ? state.periodEnd : state.asOf;
  const start = state.period === 'custom' ? state.periodStart : add(end, -Number(state.period) + 1);
  return [start, end];
}
function filterCases(rows, filters = state.filters, stream = scope()) {
  return rows.filter(c => {
    if ((stream && c.stream !== stream) || (filters.stream && c.stream !== filters.stream)) return false;
    for (const key of ['state', 'dealer', 'route', 'owner', 'reason', 'stage', 'status']) {
      if (!filters[key]) continue;
      if (key === 'owner' && filters[key] === 'unassigned' ? !!c.owner : c[key] !== filters[key]) return false;
    }
    if (filters.age && (filters.age === 'Over 30 days' ? age(c, state.asOf) <= 30 : ageKey(age(c, state.asOf)) !== filters.age)) return false;
    if (filters.urgent && urgency(c, state.asOf).key !== filters.urgent) return false;
    if (filters.deadline && deadlineState(c, state.asOf) !== filters.deadline) return false;
    if (filters.search && ![c.id, c.facility, c.company, c.vehicle, c.instrument].some(value => value?.toLowerCase().includes(filters.search.toLowerCase()))) return false;
    if (!filters.quick) return true;
    switch (filters.quick) {
      case 'mine': return c.status === 'open' && c.owner === roleActors[state.role];
      case 'unassigned': return c.status === 'open' && !c.owner;
      case 'today': return c.status === 'open' && (c.legalNext || c.milestone) === state.asOf && deadlineState(c, state.asOf) === 'due';
      case 'due': case 'missed': case 'unknown': return c.status === 'open' && deadlineState(c, state.asOf) === filters.quick;
      case 'conflict': return c.status === 'open' && c.evidence === 'mismatch';
      case 'external': return c.status === 'open' && ['Customer', 'Registration authority', 'Corporate filer', 'Registry feed', 'Dealer registration team'].includes(c.waitingOn);
      case 'update': return c.status === 'open' && !!c.promised && c.promised < state.asOf && !c.sent;
      default: return c.status === filters.quick;
    }
  });
}
function shell() {
  const sidebar = document.getElementById('sidebar');
  sidebar.classList.toggle('expanded', state.sidebarOpen);
  const navList = keys => '<div class="nav-list">' + keys.map(key => {
    const [name, symbol] = nav[key];
    const active = state.page === key;
    return '<button type="button" class="nav-item' + (active ? ' active' : '') + '" ' + (active ? 'aria-current="page" ' : '') + 'data-action="nav" data-value="' + key + '">' + icon(symbol, 17) + '<span>' + h(name) + '</span>' + (active ? '<i aria-hidden="true"></i>' : '') + '</button>';
  }).join('') + '</div>';
  sidebar.innerHTML = '<div class="brand"><span class="brand-mark">' + icon('brand', 26) + '</span><div><strong>CONTROL TOWER</strong><small>Vehicle finance · MBFSI</small></div></div><nav aria-label="Main navigation"><div class="nav-label">Your workspace</div>' + navList(['overview', 'roc', 'rc', 'queue']) + '<div class="nav-label secondary">Reporting</div>' + navList(['performance', 'health']) + '</nav><div class="sidebar-foot"><div class="sidebar-source"><div class="inline"><span class="status-dot' + (saved.outage ? ' stale' : '') + '"></span>' + (saved.outage ? 'Registry feed stale' : 'Sample feeds available') + '</div><small>Prototype · Fictional records</small></div><button type="button" class="nav-item reset" data-action="reset">' + icon('refresh', 16) + 'Reset demo</button>' + (location.protocol === 'file:' ? '' : '<button type="button" class="nav-item reset" data-action="offline">' + icon('file', 16) + 'Download offline demo</button>') + '</div>';
  if (!document.getElementById('role')) {
    document.getElementById('topbar').innerHTML = '<div class="top-left">' + buttons(icon('menu'), 'menu', 'aria-label="Toggle menu" aria-expanded="false"', 'icon-btn menu-toggle') + '<div class="header-context" id="header-context"></div></div><div class="top-right"><span class="demo-label"><i class="status-dot" aria-hidden="true"></i> Demo snapshot</span><span class="header-date" id="header-date"></span><select class="role" id="role" aria-label="Demo role">' + options([['Management', 'Management'], ['Operations', 'Operations'], ['Reviewer', 'Legal / Reviewer']], state.role) + '</select></div>';
  }
  document.getElementById('header-context').innerHTML = '<span>Workspace</span><span aria-hidden="true" class="breadcrumb-slash">/</span><strong>' + h(nav[state.page][0]) + '</strong>';
  document.getElementById('header-date').textContent = fmt(state.asOf);
  document.getElementById('role').value = state.role;
  document.querySelector('.menu-toggle').setAttribute('aria-expanded', String(state.sidebarOpen));
}
function searchForm() {
  const form = document.createElement('form');
  form.id = 'global-search';
  form.className = 'global-search';
  form.setAttribute('role', 'search');
  form.innerHTML = icon('search', 17) + '<input id="global-input" type="search" name="query" aria-label="Search by case, facility or borrower" placeholder="Find a case or facility…">';
  return form;
}
function selectFilter(key, items, placeholder) {
  return '<label>' + h(filterNames[key]) + '<select data-filter="' + key + '">' + options(items, state.filters[key], placeholder) + '</select></label>';
}
function globalFilters() {
  let html = '<div class="filters"><div class="filter-group"><label>As of <input type="date" data-filter="asOf" min="' + FIRST_DAY + '" max="' + TODAY + '" value="' + state.asOf + '"></label><label>Reporting period<select data-filter="period">' + options([['7', 'Last 7 days'], ['30', 'Last 30 days'], ['custom', 'Custom range']], state.period) + '</select></label>';
  if (!scope()) html += selectFilter('stream', [['RC', 'RC only'], ['ROC', 'ROC only']], 'All streams');
  html += selectFilter('state', states, 'All states') + '</div><div class="filter-search" id="search-slot"></div>' + buttons(icon('filter', 16) + ' Filters', 'filters', 'aria-expanded="' + state.moreFilters + '"', 'small filter-button');
  if (state.period === 'custom') html += '<div class="filter-group filter-extra"><label>Period start <input type="date" data-filter="periodStart" max="' + state.periodEnd + '" value="' + state.periodStart + '"></label><label>Period end <input type="date" data-filter="periodEnd" min="' + state.periodStart + '" max="' + state.asOf + '" value="' + state.periodEnd + '"></label></div>';
  if (state.moreFilters) {
    const allowedStream = scope() || state.filters.stream;
    const items = allowedStream ? reasons[allowedStream] : Object.values(reasons).flat();
    html += '<div class="filter-group filter-extra">' + selectFilter('dealer', dealers, 'All dealers') + selectFilter('route', routes, 'All routes') + selectFilter('owner', [...owners, ['unassigned', 'Unassigned']], 'All owners') + selectFilter('age', [...ages, 'Over 30 days'], 'All age bands') + selectFilter('reason', items.map(reason => [reason[0], reason[1]]), 'All reasons') + selectFilter('urgent', [['red', 'Critical'], ['amber', 'At risk'], ['grey', 'Unknown or scheduled'], ['green', 'On track']], 'All urgency levels') + selectFilter('deadline', [['due', 'Due in 7 days'], ['missed', 'Confirmed miss'], ['unknown', 'Unknown'], ['complete', 'Milestone complete']], 'All deadline states') + '</div>';
  }
  html += '</div>';
  const active = Object.entries(state.filters).filter(([key, value]) => value && !(key === 'status' && value === 'open') && !(key === 'quick' && value === 'open'));
  if (active.length) {
    const display = (key, value) => key === 'reason' ? reasonText(value) : key === 'stage' ? stages[value] : key === 'quick' ? quickViews.find(view => view[1] === value)?.[0] || value : key === 'urgent' ? ({ red: 'Critical', amber: 'At risk', grey: 'Unknown or scheduled', green: 'On track' })[value] : value;
    html += '<div class="filter-chips" aria-label="Active filters">' + active.map(([key, value]) => '<button class="chip" type="button" data-action="remove-filter" data-key="' + key + '" aria-label="Remove ' + h(filterNames[key]) + ' filter">' + h(filterNames[key] + ': ' + display(key, value)) + icon('cross', 12) + '</button>').join('') + buttons('Clear all', 'clear-filters', '', 'small ghost') + '</div>';
  }
  return html;
}
function pageHeader() {
  const action = state.page === 'overview' ? buttons(icon('queue', 17) + ' Open action queue', 'nav', 'data-value="queue"', 'hero-action') :
    state.page === 'health' ? buttons(icon('refresh', 15) + (saved.outage ? ' Restore registry feed' : ' Simulate registry outage'), 'outage', '', 'primary') : '';
  const art = state.page === 'overview' ? '<div class="workflow-icon" aria-hidden="true"><span>' + icon('file', 24) + '</span><span>' + icon('vehicle', 24) + '</span><span>' + icon('check', 22) + '</span></div>' : '';
  const eyebrow = ['performance', 'health'].includes(state.page) ? 'MBFSI / REPORTING' : 'MBFSI / VEHICLE FINANCE OPERATIONS';
  return '<div class="page-head"><div><div class="eyebrow">' + eyebrow + '</div><h1>' + h(nav[state.page][0]) + '</h1><p>' + h(description[state.page]) + '</p></div><div class="hero-side">' + action + art + '</div></div><div class="workspace-notice">' + icon(saved.outage ? 'alarm' : 'database', 15) + '<strong>Prototype workspace</strong><span aria-hidden="true">·</span><span>Case-brief totals with simulated case records and source checks.</span></div>';
}
function metric(label, value, detail, symbol, attrs, featured = false) {
  return '<button type="button" class="metric' + (featured ? ' featured' : '') + '" ' + attrs + '><span class="metric-head">' + h(label) + '<span class="metric-icon">' + icon(symbol, 43) + '</span></span><strong class="metric-value">' + n(value) + '</strong><span class="metric-sub">' + h(detail) + '</span></button>';
}
function signal(label, value, symbol, cls, attrs) {
  return '<button type="button" class="signal" ' + attrs + '><span class="inline"><span class="' + cls + '">' + icon(symbol, 17) + '</span>' + h(label) + '</span><strong>' + n(value) + '</strong></button>';
}
function signals(open) {
  const roc = scope() === 'ROC';
  const count = key => open.filter(c => deadlineState(c, state.asOf) === key).length;
  return '<div class="signal-grid">' + signal('Due in 7 days', count('due'), 'clock', 'warning-icon', drill('quick', 'due')) +
    signal(roc ? 'Ordinary period missed' : 'Confirmed misses', count('missed'), 'alarm', 'critical-icon', drill('quick', 'missed')) +
    signal('Deadline status unknown', count('unknown'), 'question', '', drill('quick', 'unknown')) + '</div>';
}
function segments(key, values, active) {
  return '<div class="segments" aria-label="' + (key === 'reasonStream' ? 'Pending reasons stream' : 'Trend stream') + '">' + values.map(value => '<button type="button" class="' + (value === active ? 'active' : '') + '" aria-pressed="' + (value === active) + '" data-action="segment" ' + relatedFilter(key, value) + '>' + h(value) + '</button>').join('') + '</div>';
}
function panelHeader(title, note, right = '') {
  return '<div class="panel-head"><div><h2>' + h(title) + '</h2>' + (note ? '<p>' + h(note) + '</p>' : '') + '</div>' + right + '</div>';
}
function reasonPanel(open, forced = '') {
  const stream = forced || state.filters.stream || state.reasonStream;
  const list = open.filter(c => c.stream === stream);
  const counts = reasons[stream].map(([key, label]) => {
    const rows = list.filter(c => c.reason === key);
    return { key, label, rows, blocked: median(rows.map(c => span(state.asOf, c.reasonSince)).filter(days => days !== null && days >= 0)) };
  }).sort((a, b) => b.rows.length - a.rows.length);
  const toggle = forced || state.filters.stream ? '' : segments('reasonStream', ['ROC', 'RC'], stream);
  return '<section class="panel">' + panelHeader('Why cases are pending', n(list.length) + ' open ' + stream + ' obligations · sample reasons', toggle) + '<div class="panel-body">' +
    (list.length ? '<div class="reason-scale" aria-hidden="true"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div><div class="reason-list">' + counts.filter(entry => entry.rows.length).map(entry => {
      const waiting = reasonMap[entry.key][4];
      const descriptor = n(entry.rows.length) + ' · ' + pct(entry.rows.length, list.length);
      const filled = Math.max(1, Math.round(entry.rows.length * 32 / list.length));
      const dots = '<span class="dot-rail" aria-hidden="true">' + Array.from({ length: 32 }, (_, i) => '<i' + (i < filled ? ' class="filled"' : '') + '></i>').join('') + '</span>';
      return '<button type="button" class="reason-row" ' + drill('reason', entry.key) + ' data-stream="' + stream + '" title="' + h('Median ' + (entry.blocked ?? 'unknown') + ' days blocked · Usually waiting on ' + waiting) + '"><span class="reason-line"><span>' + h(entry.label) + '</span><strong>' + descriptor + '</strong></span>' + dots + '</button>';
    }).join('') + '</div><p class="caption">Select a reason to see who owns the next action. Hover for median time blocked and the typical dependency.</p>' : '<div class="empty">No open obligations match these filters.</div>') + '</div></section>';
}
function trendPanel(rows) {
  const stream = state.filters.stream || state.trendStream;
  const streamRows = rows.filter(c => c.stream === stream);
  const [start, end] = range();
  const points = Array.from({ length: 6 }, (_, i) => add(state.asOf, (i - 5) * 7)).filter(date => date >= FIRST_DAY);
  const series = points.map(date => ({ date, value: streamRows.filter(c => statusAt(c, date) === 'open').length }));
  const flow = movement(streamRows, start, end);
  const first = series[0]?.value || 0, last = series.at(-1)?.value || 0;
  const alt = series.map(point => fmt(point.date) + ': ' + n(point.value)).join(', ');
  const low = Math.min(...series.map(point => point.value)), high = Math.max(...series.map(point => point.value));
  const safe = Math.max(high - low, 4);
  const x = i => 42 + i * 440 / Math.max(series.length - 1, 1);
  const y = value => 134 - (value - low) * 101 / safe;
  const poly = series.map((point, i) => x(i) + ',' + y(point.value)).join(' ');
  const chart = series.length < 2 || !streamRows.length ? '<div class="empty">No comparable history for this selection.</div>' :
    '<svg class="line-chart" role="img" aria-label="' + h('Weekly open backlog. ' + alt) + '" viewBox="0 0 510 171">' +
    [0, .33, .66, 1].map(p => '<line x1="42" y1="' + y(low + safe * p) + '" x2="482" y2="' + y(low + safe * p) + '" stroke="#e3e7dc"/><text x="1" y="' + (y(low + safe * p) + 4) + '">' + n(Math.round(low + safe * p)) + '</text>').join('') +
    '<polyline points="' + poly + '" fill="none" stroke="#4f7358" stroke-width="2.5" stroke-linejoin="round"/>' +
    series.map((point, i) => '<circle cx="' + x(i) + '" cy="' + y(point.value) + '" r="4" fill="#416449" stroke="#fffefa" stroke-width="1.2"><title>' + h(fmt(point.date) + ' · ' + n(point.value) + ' ' + stream + ' open') + '</title></circle><text x="' + x(i) + '" y="158" text-anchor="middle">' + h(fmt(point.date).replace(/ 2026$/, '')) + '</text>').join('') + '</svg>';
  const legend = [['New', flow.new], ['Verified closed', flow.close], ['Reopened', flow.reopen], ['Reinstated', flow.reinstate], ['Excluded', flow.exclude]];
  return '<section class="panel">' + panelHeader('Open backlog trend', 'Weekly snapshots · simulated history', state.filters.stream ? '' : segments('trendStream', ['RC', 'ROC'], stream)) +
    '<div class="panel-body"><div class="chart-brief"><strong>' + n(last) + ' open ' + stream + '</strong><span>' + (series.length > 1 ? (last - first >= 0 ? '+' : '−') + n(Math.abs(last - first)) + ' across chart period' : '') + '</span></div>' + chart +
    '<div class="flow-inline">' + legend.map(([label, value]) => '<span>' + label + ' <strong>' + n(value) + '</strong></span>').join('') + '</div><p class="caption">Event totals from ' + h(fmt(start)) + ' to ' + h(fmt(end)) + '.</p></div></section>';
}
function movement(rows, start, end) {
  const counts = { new: 0, close: 0, reopen: 0, reinstate: 0, exclude: 0 };
  for (const c of rows) for (const entry of events(c)) {
    if (entry.type in counts && inPeriod(entry.date, start, end)) counts[entry.type] += 1;
  }
  return counts;
}
function ageingPanel(open) {
  const rows = ages.map(label => {
    const segment = open.filter(c => ageKey(age(c, state.asOf)) === label);
    return [label, segment.filter(c => c.stream === 'RC').length, segment.filter(c => c.stream === 'ROC').length];
  });
  const max = Math.max(1, ...rows.map(row => row[1] + row[2]));
  const over = rows[1][2] + rows[2][2];
  const rc = open.filter(c => c.stream === 'RC').length;
  const roc = open.length - rc;
  const rcShare = open.length ? rc * 100 / open.length : 0;
  const rocShare = open.length ? 100 - rcShare : 0;
  const ring = '<div class="portfolio-ring"><svg role="img" aria-label="' + h(n(rc) + ' RC and ' + n(roc) + ' ROC open obligations') + '" viewBox="0 0 120 120">' +
    '<circle cx="60" cy="60" r="47" fill="none" stroke="#dfe7d8" stroke-width="12"/>' +
    '<circle cx="60" cy="60" r="47" pathLength="100" fill="none" stroke="#55745b" stroke-width="12" stroke-dasharray="' + rcShare + ' 100" transform="rotate(-90 60 60)"/>' +
    (rocShare ? '<circle cx="60" cy="60" r="47" pathLength="100" fill="none" stroke="#aa8952" stroke-width="12" stroke-dasharray="' + rocShare + ' 100" stroke-dashoffset="-' + rcShare + '" transform="rotate(-90 60 60)"/>' : '') +
    '<text class="ring-value" x="60" y="62">' + n(open.length) + '</text><text class="ring-label" x="60" y="78">open obligations</text></svg></div>';
  return '<section class="panel ageing-panel">' + panelHeader('Backlog by age', 'Calendar days since the obligation opened') + '<div class="panel-body"><div class="ageing-layout">' + ring + '<div class="age-list">' +
    rows.map(([label, rc, roc]) => '<div><div class="age-label"><button type="button" class="text-btn" ' + drill('age', label) + '>' + label + '</button><span>' + n(rc + roc) + '</span></div><div class="age-track">' +
    [['RC', rc], ['ROC', roc]].filter(item => item[1]).map(([kind, value]) => '<button type="button" ' + drill('age', label) + ' data-stream="' + kind + '" style="width:' + (value * 100 / max) + '%" aria-label="' + h(kind + ', ' + label + ', ' + n(value)) + '" title="' + h(kind + ' · ' + n(value)) + '"></button>').join('') + '</div><div class="age-composition">' + [['RC', rc], ['ROC', roc]].map(([kind, value]) => '<button class="text-btn" type="button" ' + drill('age', label) + ' data-stream="' + kind + '">' + kind + ' ' + n(value) + '</button>').join('') + '</div></div>').join('') +
    '</div></div><div class="legend"><span><i></i> RC</span><span><i></i> ROC</span></div>' +
    (over ? '<button type="button" class="age-review" ' + drill('age', 'Over 30 days') + ' data-stream="ROC"><span><strong>ROC filing review</strong><small>Use confirmed charge dates and filing evidence to check deadlines.</small></span><b>' + n(over) + '<small>open over 30 days</small></b></button>' : '') +
    '</div></section>';
}
function exposure(open) {
  const balances = new Map();
  open.forEach(c => { if (!balances.has(c.facility) || balances.get(c.facility) == null) balances.set(c.facility, c.balance ?? null); });
  return { count: balances.size, amount: [...balances.values()].reduce((sum, value) => sum + (value || 0), 0), missing: [...balances.values()].filter(value => value == null).length };
}
function exposurePanel(open) {
  const facility = exposure(open);
  const unassigned = open.filter(c => !c.owner).length;
  const external = open.filter(c => ['Customer', 'Registration authority', 'Corporate filer', 'Registry feed', 'Dealer registration team'].includes(c.waitingOn)).length;
  return '<section class="panel">' + panelHeader('Ownership and exposure', 'Open obligations in the current selection') + '<div class="panel-body"><dl class="details-grid"><div><dt>Outstanding balance of linked facilities</dt><dd><strong>' + money.format(facility.amount) + '</strong></dd></div><div><dt>Unique facilities</dt><dd>' + n(facility.count) + '</dd></div><div><dt>Unassigned cases</dt><dd><button class="text-btn" type="button" ' + drill('quick', 'unassigned') + '>' + n(unassigned) + ' cases</button></dd></div><div><dt>Waiting on an external party</dt><dd><button class="text-btn" type="button" ' + drill('quick', 'external') + '>' + n(external) + ' cases</button></dd></div></dl><p class="caption">Each balance is counted once. ' + n(facility.missing) + ' linked facilities have no balance recorded.</p></div></section>';
}
function sectionIntro(label, title, action = '') {
  return '<div class="section-intro"><div><div class="eyebrow">' + h(label) + '</div><h2>' + h(title) + '</h2></div>' + action + '</div>';
}
function attentionCard(c, theme) {
  const u = urgency(c, state.asOf);
  const title = c.id === 'ROC-014' && c.reason === 'signatures' ? 'Corporate filing needs signatures' :
    c.id === 'RC-027' && c.reason === 'mismatch' ? 'Financier entry needs correction' : reasonText(c.reason);
  const active = c.legalNext || c.milestone;
  const remaining = active ? span(active, state.asOf) : null;
  const summary = c.evidence === 'mismatch' ? 'Evidence conflict' : remaining === null ? 'Follow-up' : remaining < 0 ? n(-remaining) + ' days past' :
    remaining === 0 ? 'Due today' : n(remaining) + (remaining === 1 ? ' day left' : ' days left');
  const label = c.evidence === 'mismatch' ? 'Financier verification blocked' : active ? c.deadlineType : 'Next action and owner on the case';
  return '<article class="focus-card ' + theme + '"><div class="focus-top"><span class="badge ' + u.key + '">' + h(u.label) + ' · ' + c.stream + '</span><span class="focus-id">' + h(c.id) + '</span></div><div class="focus-mark" aria-hidden="true">' + icon(c.stream === 'RC' ? 'vehicle' : 'file', 128) + '</div><h3>' + h(title) + '</h3><p>' + h(c.action) + '</p><div class="focus-path">' + h(c.owner || 'Unassigned') + '<span aria-hidden="true"> / </span>' + h(stages[c.stage]) + '</div><div class="focus-footer"><div><strong>' + h(summary) + '</strong><small>' + h(label) + '</small></div>' + buttons('Review case', 'case', 'data-value="' + h(c.id) + '" aria-label="Review case ' + h(c.id) + '"', '') + '</div></article>';
}
function attention(open) {
  const preferred = ['ROC-014', 'RC-027', 'RC-044'].map(id => open.find(c => c.id === id)).filter(Boolean);
  const filling = open.filter(c => !preferred.includes(c)).sort(prioritySort);
  const events = [...preferred, ...filling.slice(0, Math.max(0, 3 - preferred.length))];
  const cards = events.slice(0, 2).map((c, i) => attentionCard(c, i === 0 ? 'forest' : 'butter')).join('');
  const third = events[2];
  return sectionIntro('Attention required', 'Cases that need a closer look', buttons('Review critical cases', 'drill', relatedFilter('urgent', 'red') + ' data-target="queue"', 'small ghost')) +
    (cards ? '<div class="focus-grid">' + cards + '</div>' : '<div class="panel empty attention-empty">No open cases match these filters.</div>') +
    (third ? '<div class="watch-strip"><div><strong>' + h(reasonText(third.reason)) + '</strong><span>' + h(third.id + ' · ' + third.action) + '</span></div>' + buttons('Review case', 'case', 'data-value="' + h(third.id) + '" aria-label="Review case ' + h(third.id) + '"', 'small ghost') + '</div>' : '');
}
function overview(rows) {
  const open = rows.filter(c => c.status === 'open');
  const rc = open.filter(c => c.stream === 'RC').length;
  const roc = open.length - rc;
  const over = open.filter(c => age(c, state.asOf) > 60);
  const baselineMode = state.asOf === TODAY && !Object.keys(state.filters).length && !Object.keys(saved.patches).length;
  const baseLabel = (current, tracked) => pct(current, tracked) + ' of ' + n(tracked) + ' tracked in the case brief';
  const cards = [
    metric('Total open obligations', open.length, baselineMode ? baseLabel(open.length, baseline.RC + baseline.ROC) : 'RC and ROC obligations in this view', 'overview', drill('status', 'open'), true),
    metric('Open RC obligations', rc, baselineMode ? baseLabel(rc, baseline.RC) : 'Vehicle registration and verification', 'vehicle', drill('status', 'open', 'rc') + ' data-stream="RC"'),
    metric('Open ROC obligations', roc, baselineMode ? baseLabel(roc, baseline.ROC) : 'Corporate charge and certificate checks', 'file', drill('status', 'open', 'roc') + ' data-stream="ROC"'),
    metric('Open over 60 days', over.length, n(over.filter(c => c.stream === 'RC').length) + ' RC · ' + n(over.filter(c => c.stream === 'ROC').length) + ' ROC', 'clock', drill('age', ages[2])),
  ];
  const priority = ['ROC-014', 'RC-027', 'ROC-031', 'RC-044'].map(id => open.find(c => c.id === id)).filter(Boolean);
  return '<div class="metrics">' + cards.join('') + '</div>' + attention(open) +
    sectionIntro('Portfolio signals', 'What is keeping cases open') + signals(open) +
    '<div class="two-col">' + reasonPanel(open) + ageingPanel(open) + '</div><div class="two-col equal">' + trendPanel(rows) + exposurePanel(open) + '</div>' +
    caseTable(priority.length ? priority : [...open].sort(prioritySort).slice(0, 4), { compact: true, title: 'Cases to review', subtitle: 'Selected sample cases with different blockers', right: buttons('Open queue', 'nav', 'data-value="queue"', 'small') });
}
function streamPage(rows, stream) {
  const noStatus = { ...state.filters };
  delete noStatus.status;
  delete noStatus.quick;
  const all = filterCases(allAt(), noStatus, stream);
  const open = all.filter(c => c.status === 'open');
  const [start, end] = range();
  const closed = all.filter(c => c.status === 'closed' && inPeriod(c.closure, start, end));
  const roc = stream === 'ROC';
  const countStage = stage => open.filter(c => c.stage === stage).length;
  const mainStages = roc ? ['preparing', 'certificate'] : ['allocation', 'verification'];
  const stageKeys = roc ? ['applicability', 'preparing', 'submission', 'resubmission', 'certificate'] : ['application', 'allocation', 'verification', 'correction'];
  const attrs = stage => drill('stage', stage, state.page) + ' data-stream="' + stream + '"';
  const cards = [
    metric('Open ' + stream + ' obligations', open.length, roc ? 'All open filing and certificate stages' : 'All open registration stages', roc ? 'file' : 'vehicle', drill('status', 'open', state.page) + ' data-clean="stage,reason"', true),
    metric(stages[mainStages[0]], countStage(mainStages[0]), roc ? 'Signatures, documents, and filing prep' : 'Application submitted', 'clock', attrs(mainStages[0])),
    metric(stages[mainStages[1]], countStage(mainStages[1]), roc ? 'Filing complete · certificate pending review' : 'Number issued · confirm active financier', 'search', attrs(mainStages[1])),
    metric('Verified closures', closed.length, fmt(start) + ' – ' + fmt(end), 'check', drill('quick', 'closed', state.page)),
  ];
  const statuses = '<section class="panel">' + panelHeader('Open obligations by stage', 'The current work still required for each obligation') +
    '<div class="stage-list">' + stageKeys.map(key => '<button class="btn small" type="button" ' + attrs(key) + '><strong>' + n(countStage(key)) + '</strong> ' + stages[key] + '</button>').join('') + '</div></section>';
  let visible = rows;
  if (state.filters.quick === 'closed' || state.filters.status === 'closed') visible = visible.filter(c => inPeriod(c.closure, start, end));
  else if (!state.filters.quick && !state.filters.status) visible = visible.filter(c => c.status === 'open');
  const note = roc ? 'The demo uses a 30-day ordinary filing milestone from the confirmed charge creation date. A completed filing and a verified CHG-2 are separate milestones.' : 'Application submission, number allotment, active financier verification, and physical card receipt are tracked separately.';
  return '<div class="metrics">' + cards.join('') + '</div>' + signals(open) + '<div class="two-col">' + reasonPanel(open, stream) + '<div>' + statuses + '<div class="note" style="margin-top:10px">' + note + '</div></div></div>' +
    caseTable(visible, { title: roc ? 'Corporate charge cases' : 'Vehicle registration cases', subtitle: 'Select an obligation to review evidence, ownership and next steps.' });
}
function prioritySort(a, b) {
  const p = urgency(a, state.asOf), q = urgency(b, state.asOf);
  return p.score - q.score || (p.slack ?? Infinity) - (q.slack ?? Infinity) || (a.actionDue || 'z').localeCompare(b.actionDue || 'z') || (b.balance || 0) - (a.balance || 0) || a.id.localeCompare(b.id);
}
function compare(a, b) {
  if (state.sort === 'priority') return (state.ascending ? 1 : -1) * prioritySort(a, b);
  const attribute = key => state.sort === 'age' ? age(key, state.asOf) : state.sort === 'due' ? key.legalNext || key.milestone || 'z' : key[state.sort] || '';
  const x = attribute(a), y = attribute(b);
  const order = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
  return (state.ascending ? 1 : -1) * (order || a.id.localeCompare(b.id));
}
function urgencyBadge(c) {
  const u = urgency(c, state.asOf);
  return '<span class="badge ' + u.key + '" title="' + h(u.detail) + '">' + h(u.label) + '</span>';
}
function deadlineLabel(c) {
  const active = c.legalNext || c.milestone;
  const deadline = deadlineState(c, state.asOf);
  if (c.stream === 'ROC' && c.fileCompleted && c.ordinaryDue) {
    const next = c.legalNext && c.status === 'open' ? '<small>Legal next action · ' + h(fmt(c.legalNext)) + '</small>' : '';
    return (c.fileCompleted > c.ordinaryDue ? 'Ordinary filing late' : 'Ordinary filing complete') + '<small>Filed ' + h(fmt(c.fileCompleted)) + '</small>' + next;
  }
  if (!active) return deadline === 'unknown' ? 'Unknown' : '<span aria-label="No active deadline">—</span>';
  const remaining = span(active, state.asOf);
  const detail = c.legalNext ? 'Legal-approved next action' : c.deadlineType;
  return h(fmt(active)) + '<small>' + h(detail) + ' · ' + (remaining < 0 ? n(-remaining) + 'd past' : remaining === 0 ? 'today' : n(remaining) + 'd left') + '</small>';
}
function sortable(label, key, compact) {
  if (compact || !key) return '<th scope="col">' + label + '</th>';
  const active = state.sort === key;
  return '<th scope="col" aria-sort="' + (active ? state.ascending ? 'ascending' : 'descending' : 'none') + '"><button class="text-btn" type="button" data-action="sort" data-value="' + key + '">' + label + (active ? state.ascending ? ' ▲' : ' ▼' : '') + '</button></th>';
}
function caseTable(rows, { compact = false, title, subtitle, right = '' }) {
  const ordered = compact ? rows : [...rows].sort(compare);
  const pageSize = 12;
  const maxPage = Math.max(1, Math.ceil(ordered.length / pageSize));
  state.pageNumber = Math.min(state.pageNumber, maxPage);
  const shown = compact ? ordered : ordered.slice((state.pageNumber - 1) * pageSize, state.pageNumber * pageSize);
  const columns = [['Obligation', 'id'], ['Urgency', 'priority'], ['Stage and blocker', 'stage'], ['Age', 'age'], ['Deadline', 'due'], ['Owner and action', 'owner'], ['Latest evidence', '']];
  const dom = shown.map(c => '<tr><td><button type="button" class="text-btn" data-action="case" data-value="' + h(c.id) + '">' + h(c.id) + '</button><small>' + h(c.facility) + '</small></td><td>' + urgencyBadge(c) + '</td><td>' + h(stages[c.stage]) + (c.status === 'open' ? '<small>' + h(reasonText(c.reason)) + '</small>' : '') + '</td><td>' + n(age(c, state.asOf)) + 'd<small>' + n(Math.max(0, span(state.asOf, c.stageSince))) + 'd in stage</small></td><td>' + deadlineLabel(c) + '</td><td>' + h(c.owner || 'Unassigned') + '<small>' + h(c.status === 'open' ? c.action : 'No open action') + (c.status === 'open' && c.actionDue ? ' · ' + h(fmt(c.actionDue)) : '') + '</small>' + (c.status === 'open' ? '<small>Waiting on ' + h(c.waitingOn) + '</small>' : '') + '</td><td>' + h(outcomeLabel[c.evidence]) + (c.evidenceDate ? '<small>' + h(c.evidenceSource) + ' · ' + h(fmt(c.evidenceDate)) + '</small>' : '') + '</td></tr>').join('');
  return '<section class="panel table-panel" id="cases-panel">' + panelHeader(title, subtitle, right) + (shown.length ? '<div class="table-wrap"><table class="table-min"><thead><tr>' + columns.map(([label, key]) => sortable(label, key, compact)).join('') + '</tr></thead><tbody>' + dom + '</tbody></table></div>' : '<div class="empty">No cases match this selection. Adjust a filter or clear the current search.</div>') +
    (!compact ? '<div class="table-foot"><span>' + (shown.length ? n((state.pageNumber - 1) * pageSize + 1) + '–' + n((state.pageNumber - 1) * pageSize + shown.length) + ' of ' + n(rows.length) + ' obligations' : '0 obligations') + '</span><div class="inline">' + buttons('Previous', 'paginate', 'data-value="-1"' + (state.pageNumber <= 1 ? ' disabled' : ''), 'small') + '<span>Page ' + n(state.pageNumber) + ' of ' + n(maxPage) + '</span>' + buttons('Next', 'paginate', 'data-value="1"' + (state.pageNumber >= maxPage ? ' disabled' : ''), 'small') + '</div></div>' : '') + '</section>';
}
function queuePage(rows) {
  let visible = rows;
  const active = state.filters.quick || (state.filters.status === 'closed' ? 'closed' : state.filters.status === 'excluded' ? 'excluded' : state.filters.search && !state.filters.status ? '' : 'open');
  if (!state.filters.quick && !state.filters.status && !state.filters.search) visible = visible.filter(c => c.status === 'open');
  if (active === 'closed') {
    const [start, end] = range();
    visible = visible.filter(c => inPeriod(c.closure, start, end));
  }
  if (active === 'excluded') {
    const [start, end] = range();
    visible = visible.filter(c => inPeriod(c.excludedAt, start, end));
  }
  return '<div class="quick" aria-label="Quick filters">' + quickViews.map(([label, key]) => buttons(h(label), 'quick', 'data-value="' + key + '" aria-pressed="' + (active === key) + '"', 'small' + (active === key ? ' active' : ''))).join('') +
    '</div>' + caseTable(visible, { title: 'Obligations', subtitle: 'Critical conflicts and deadlines appear first in the default sort.' });
}
function performance(rows) {
  const [start, end] = range();
  const closed = rows.filter(c => c.status === 'closed' && inPeriod(c.closure, start, end));
  const eligibleRC = days => rows.filter(c => c.stream === 'RC' && c.status !== 'excluded' && c.disbursement && span(end, c.disbursement) >= days && inPeriod(add(c.disbursement, days), start, end));
  const matureROC = rows.filter(c => c.stream === 'ROC' && c.status !== 'excluded' && c.ordinaryDue && inPeriod(c.ordinaryDue, start, end));
  const unknownFiling = rows.filter(c => c.status === 'open' && c.stream === 'ROC' && (!c.chargeDate || deadlineState(c, end) === 'unknown')).length;
  const promises = rows.filter(c => inPeriod(c.promised, start, end));
  const sentOnTime = promises.filter(c => c.sent && c.sent <= c.promised).length;
  const audited = closed.filter(c => c.auditChecked);
  const unsupported = audited.filter(c => c.unsupported).length;
  const requests = rows.filter(c => c.stream === 'RC' && inPeriod(c.opened, start, end));
  const first = requests.filter(c => c.requestCount > 0).length;
  const repeat = requests.reduce((sum, c) => sum + Math.max(0, c.requestCount - 1), 0);
  const customers = new Set(requests.map(c => c.facility)).size;
  const attempted = rows.filter(c => c.evidenceDate && inPeriod(c.evidenceDate, start, end));
  const matched = attempted.filter(c => c.evidence === 'verified').length;
  const card = (title, value, detail) => '<section class="panel">' + panelHeader(title, '') + '<div class="panel-body"><strong>' + h(value) + '</strong><p class="caption">' + h(detail) + '</p></div></section>';
  const metricRate = (title, opportunities, numerator, suffix = '') => card(title, pct(numerator, opportunities.length), n(numerator) + ' of ' + n(opportunities.length) + (suffix ? ' · ' + suffix : ' eligible obligations'));
  const cards = [30, 60].map(days => {
    const eligible = eligibleRC(days);
    const yes = eligible.filter(c => c.closure && c.closure <= add(c.disbursement, days)).length;
    return metricRate('RC verified by day ' + days, eligible, yes);
  });
  cards.push(metricRate('ROC confirmed on-time filing', matureROC, matureROC.filter(c => c.fileCompleted && c.fileCompleted <= c.ordinaryDue).length, n(unknownFiling) + ' open ROC records have an unknown deadline or filing status in this view'));
  cards.push(metricRate('Promised updates on time', promises, sentOnTime, n(promises.filter(c => !c.sent).length) + ' updates still pending'));
  cards.push(metricRate('Unsupported closures', audited, unsupported, 'independently reviewed'));
  cards.push(metricRate('Evidence coverage', attempted, matched, n(attempted.filter(c => c.evidence === 'blank').length) + ' blank · ' + n(attempted.filter(c => c.evidence === 'unavailable').length) + ' unavailable'));
  cards.push(card('Repeat requests per 100 customers', customers ? (repeat * 100 / customers).toFixed(1) : '—', n(first) + ' first requests · ' + n(repeat) + ' repeat requests · ' + n(customers) + ' fictional customers'));
  const durations = [
    ['Invoice to registration number', rows.filter(c => c.stream === 'RC' && inPeriod(c.numberDate, start, end)).map(c => span(c.numberDate, c.invoice))],
    ['Registration number to financier verification', closed.filter(c => c.stream === 'RC').map(c => span(c.closure, c.numberDate))],
    ['Completed filing to verified CHG-2', closed.filter(c => c.stream === 'ROC').map(c => span(c.closure, c.fileCompleted))],
  ];
  return '<p class="note">Reporting period ' + h(fmt(start)) + ' to ' + h(fmt(end)) + '. The day 30 and day 60 rates use cases reaching the relevant milestone during this period.</p><div class="performance-grid">' + cards.join('') + '</div><section class="panel table-panel">' + panelHeader('Time between milestones', 'Calendar days · sample observations') + '<div class="table-wrap"><table><thead><tr><th>Milestone</th><th>Median</th><th>90th percentile</th><th>Observations</th></tr></thead><tbody>' + durations.map(([label, values]) => {
    const valid = values.filter(v => v !== null && v >= 0);
    return '<tr><td>' + h(label) + '</td><td>' + (median(valid) ?? '—') + '</td><td>' + (percentile(valid, .9) ?? '—') + '</td><td>' + n(valid.length) + '</td></tr>';
  }).join('') + '</tbody></table></div></section>';
}
function health(rows) {
  const open = rows.filter(c => c.status === 'open');
  const [start, end] = range();
  const counts = movement(rows, start, end);
  const opening = rows.filter(c => statusAt(c, add(start, -1)) === 'open').length;
  const ending = rows.filter(c => statusAt(c, end) === 'open').length;
  const reconciliation = opening + counts.new + counts.reopen + counts.reinstate - counts.close - counts.exclude - ending;
  const countsLabel = [['Starting open', opening], ['Opened', counts.new], ['Reopened', counts.reopen], ['Reinstated', counts.reinstate], ['Verified closures', counts.close], ['Exclusions', counts.exclude], ['Ending open', ending], ['Reconciliation difference', reconciliation]];
  return '<section class="panel table-panel">' + panelHeader('Source refresh', 'Simulated feeds and last successful retrieval in IST') + '<div class="table-wrap"><table><thead><tr><th>Source</th><th>Status</th><th>Last successful refresh</th></tr></thead><tbody>' + metricsSources.map(source => {
    const stale = source.id === 'registry' && saved.outage;
    return '<tr><td>' + h(source.name) + '</td><td><span class="badge ' + (stale ? 'amber">Stale' : 'green">Available') + '</span></td><td>' + h(source.last) + '</td></tr>';
  }).join('') + '</tbody></table></div></section><div class="two-col equal"><section class="panel">' + panelHeader('Record quality', 'Current filtered population') + '<div class="panel-body"><dl class="details-grid"><div><dt>Unassigned open cases</dt><dd><button class="text-btn" type="button" ' + drill('quick', 'unassigned') + '>' + n(open.filter(c => !c.owner).length) + '</button></dd></div><div><dt>Unknown deadline status</dt><dd><button class="text-btn" type="button" ' + drill('quick', 'unknown') + '>' + n(open.filter(c => deadlineState(c, state.asOf) === 'unknown').length) + '</button></dd></div><div><dt>Duplicate obligation IDs</dt><dd>' + n(rows.length - new Set(rows.map(c => c.id)).size) + '</dd></div><div><dt>Open evidence incomplete</dt><dd>' + n(open.filter(c => c.evidence !== 'verified').length) + '</dd></div></dl></div></section><section class="panel">' + panelHeader('Backlog reconciliation', fmt(start) + ' – ' + fmt(end)) + '<div class="panel-body"><dl class="details-grid">' + countsLabel.map(([label, value]) => '<div><dt>' + h(label) + '</dt><dd>' + n(value) + '</dd></div>').join('') + '</dl></div></section></div>';
}
function render() {
  const field = document.getElementById('global-input');
  const searchWasFocused = !!field && field === document.activeElement;
  const search = field?.form || searchForm();
  const input = search.querySelector('input');
  const selection = searchWasFocused ? [input.selectionStart, input.selectionEnd] : null;
  if (!searchWasFocused) input.value = state.filters.search || '';
  shell();
  const rows = filterCases(allAt());
  const pages = { overview, roc: items => streamPage(items, 'ROC'), rc: items => streamPage(items, 'RC'), queue: queuePage, performance, health };
  document.getElementById('main').innerHTML = pageHeader() + globalFilters() +
    (saved.outage ? '<div class="banner stale" role="status"><strong>Source stale.</strong> Vehicle registry lookup is unavailable. The last successful snapshot from 30 Nov 2026, 08:46 IST is retained.</div>' : '') +
    (state.asOf !== TODAY ? '<div class="note">Historical simulation · case-level milestone snapshots are illustrative and read-only.</div>' : '') +
    pages[state.page](rows) + '<footer class="page-foot">Case-brief baseline for aggregate totals. Case details, pending-reason counts and trends are simulated. Reporting times are in IST.</footer>';
  document.getElementById('search-slot').replaceWith(search);
  if (searchWasFocused) {
    input.focus({ preventScroll: true });
    if (selection[0] !== null) input.setSelectionRange(...selection);
  }
  document.title = nav[state.page][0] + ' · Vehicle Finance Control Tower';
  if (state.drawer) renderDrawer();
}

function field(label, content, wide = false) {
  return '<label class="field-label' + (wide ? ' wide' : '') + '">' + h(label) + content + '</label>';
}
function summaryFields(items) {
  return '<dl class="details-grid">' + items.map(([label, value]) => '<div><dt>' + h(label) + '</dt><dd>' + h(value || '—') + '</dd></div>').join('') + '</dl>';
}
function input(name, value, attributes = '', type = 'text') {
  return '<input class="input" name="' + name + '" type="' + type + '" value="' + h(value) + '" ' + attributes + '>';
}
function dateInput(name, value, historical = false) {
  return input(name, value, historical ? 'max="' + TODAY + '"' : '', 'date');
}
function selectInput(name, values, active, placeholder) {
  return '<select name="' + name + '">' + options(values, active, placeholder) + '</select>';
}
function textarea(name, value, attrs = '') {
  return '<textarea name="' + name + '" ' + attrs + '>' + h(value) + '</textarea>';
}
function form(tag, fields, label) {
  return '<form data-case-form="' + tag + '"><div class="form-grid">' + fields.join('') +
    '</div><div class="inline drawer-actions"><button type="submit" class="btn primary">' + h(label) + '</button></div></form>';
}
function guidance(c) {
  const u = urgency(c, state.asOf);
  return '<div class="note"><strong>' + h(u.label) + '.</strong> ' + h(u.detail) + '</div>';
}
function caseSummary(c) {
  const stat = [
    ['Workflow stage', stages[c.stage]],
    ['Primary blocker', c.status === 'open' ? reasonText(c.reason) : 'None open'],
    ['Accountable owner', c.owner || 'Unassigned'],
    ['Waiting on', c.status === 'open' ? c.waitingOn : 'None'],
    ['Next action', c.status === 'open' ? c.action : 'None'],
    ['Action due', c.status === 'open' && c.actionDue ? fmt(c.actionDue) : 'Not set'],
    ['Days open / in stage', age(c, state.asOf) + ' / ' + Math.max(0, span(state.asOf, c.stageSince))],
    ['Days blocked', c.status === 'open' ? String(Math.max(0, span(state.asOf, c.reasonSince))) : 'None'],
    ['Deadline status', ({ missed: 'Confirmed miss', due: 'Due within 7 days', unknown: 'Unknown', none: 'None recorded', complete: 'Milestone complete', upcoming: 'Upcoming' })[deadlineState(c, state.asOf)]],
    ['Next customer update', c.promised ? fmt(c.promised) : 'None scheduled'],
  ];
  const related = allAt().filter(item => item.facility === c.facility && item.id !== c.id);
  const tasks = c.status === 'open' && canEdit() ? '<section class="detail-section"><h3>Update ownership and task</h3>' + form('task', [
    field('Owner', selectInput('owner', owners, c.owner, 'Unassigned')),
    field('Primary blocker', selectInput('reason', reasons[c.stream].map(entry => [entry[0], entry[1]]), c.reason)),
    field('Waiting on', selectInput('waitingOn', [...new Set(Object.values(reasons).flat().map(entry => entry[4]))], c.waitingOn)),
    field('Action due', dateInput('actionDue', c.actionDue)),
    field('Next action', input('action', c.action, 'required maxlength="180"'), true),
  ], 'Save task') + '</section>' : '';
  const actions = c.status === 'open' && canVerify() ? buttons('Verify and close', 'close-case', '', 'primary') + buttons('Exclude from scope', 'exclude-case', '', 'danger') :
    c.status !== 'open' && canVerify() ? buttons(c.status === 'closed' ? 'Reopen obligation' : 'Reinstate obligation', 'reopen-case', '', 'primary') : '';
  return guidance(c) + summaryFields(stat) + tasks + (actions ? '<div class="inline drawer-actions detail-section">' + actions + '</div>' : '') +
    (c.status === 'open' && !canVerify() ? '<p class="caption">The demo Legal / Reviewer role can verify closure once acceptable evidence is present.</p>' : '') +
    '<section class="detail-section"><h3>Linked obligations</h3>' + (related.length ? '<ul class="timeline">' + related.map(item => '<li><button type="button" class="text-btn" data-action="related" data-value="' + item.id + '">' + item.id + '</button> · ' + h(stages[item.stage]) + '</li>').join('') + '</ul><p class="caption">Facility balance ' + money.format(c.balance) + ' · counted once in the portfolio.</p>' : '<p class="caption">This facility has one obligation in the sample records.</p>') + '</section>';
}
function milestones(c) {
  const isRC = c.stream === 'RC';
  const list = isRC ? [
    ['Invoice issued', c.invoice], ['Delivery', c.delivery], ['Disbursement', c.disbursement], ['Application acknowledged', c.submitted],
    ['Registration number allotted', c.numberDate], ['Physical RC received', c.cardReceived], ['Financier verified and closed', c.closure],
  ] : [
    ['Charge created', c.chargeDate], ['Payment confirmed', c.payment], ['Filing completed', c.fileCompleted],
    ['CHG-2 received', c.certificateReceived], ['CHG-2 verified and closed', c.closure],
  ];
  const identity = isRC ? [['Vehicle ID', c.vehicle], ['Dealer', c.dealer], ['Registration state', c.state], ['Route', c.route], ['Temporary registration expiry', c.deadlineType === 'Temporary registration expiry' && c.milestone ? fmt(c.milestone) : 'Not recorded']] :
    [['Instrument reference', c.instrument], ['Applicability', c.applicability], ['Filing reference', c.fileReference || 'Not recorded'], ['Ordinary filing due', c.ordinaryDue ? fmt(c.ordinaryDue) : 'Unknown'], ['Legal-approved next action date', c.legalNext ? fmt(c.legalNext) : 'Not recorded']];
  const detailed = isRC ? [
    field('Application acknowledgement date', dateInput('submitted', c.submitted, true)),
    field('Number allotment date', dateInput('numberDate', c.numberDate, true)),
    field('Physical RC receipt date', dateInput('cardReceived', c.cardReceived, true)),
  ] : [
    ...(canVerify() ? [field('Confirmed charge creation date', dateInput('chargeDate', c.chargeDate, true)), field('Legal-approved next action date', dateInput('legalNext', c.legalNext))] : []),
    field('Filing reference', input('fileReference', c.fileReference, 'maxlength="35"')),
    field('Payment confirmed on', dateInput('payment', c.payment, true)),
    field('Filing completed on', dateInput('fileCompleted', c.fileCompleted, true)),
    field('CHG-2 received on', dateInput('certificateReceived', c.certificateReceived, true)),
  ];
  return summaryFields(identity) + '<section class="detail-section"><h3>Recorded milestones</h3><ul class="timeline">' +
    list.map(([label, date]) => '<li>' + h(label) + '<small>' + h(date ? fmt(date) : 'Pending') + '</small></li>').join('') +
    '</ul></section>' + (canEdit() && c.status === 'open' ? '<section class="detail-section"><h3>Record progress</h3>' + form('milestone', detailed, 'Save milestones') + '</section>' : '');
}
function evidencePanel(c) {
  const template = forms[c.stream];
  const metadata = c.stream === 'RC' ? ['Expected financier', 'MBFSI · demo legal entity'] : ['Expected company / instrument', c.company + ' / ' + c.instrument];
  const observed = c.observed || (c.evidence === 'verified' ? template.proof : 'No comparable value recorded');
  const list = [metadata, ['Observed', observed], ['Review result', outcomeLabel[c.evidence]], ['Source', c.evidenceSource || 'Not recorded'],
    ['Last result recorded', c.evidenceDate ? fmt(c.evidenceDate) : 'Not checked'], ['Reviewer', c.evidenceReviewer || 'Pending']];
  const outputs = c.stream === 'RC' ? ['unreviewed', 'verified', 'alias', 'mismatch', 'blank', 'unavailable'] : ['unreviewed', 'verified', 'mismatch', 'blank', 'unavailable'];
  return summaryFields(list) + (canEdit() && c.status === 'open' ? '<section class="detail-section"><h3>Record simulated evidence</h3>' + form('evidence', [
    field('Evidence source', selectInput('source', [template.source, template.alternative, 'Approved manual proof'], c.evidenceSource || template.source)),
    field('Check result', selectInput('outcome', outputs.map(key => [key, outcomeLabel[key]]), c.evidence === 'verified' && !canVerify() ? 'unreviewed' : c.evidence)),
    field('Observed value or evidence note', input('observed', c.observed, 'maxlength="180"'), true),
  ], 'Record evidence') + '<p class="caption">Simulated documents and outcomes only. Verified matches require the Legal / Reviewer role.</p></section>' : '') +
    (c.stream === 'RC' && c.status === 'open' && canEdit() ? buttons('Run simulated registry check', 'lookup-case', '', 'small') : '');
}
function communication(c) {
  const standard = c.stream === 'RC' ?
    (c.numberDate ? 'Your registration number has been issued. We are verifying the finance entry and will update you' : 'We are following up on your vehicle registration and will update you') :
    (c.fileCompleted ? 'Your charge filing has been completed. We are verifying the certificate and will update you' : 'We are following up on your charge filing and will update you');
  const message = c.draft || standard + (c.promised ? ' on ' + fmt(c.promised) + '.' : ' after our next status check.');
  return summaryFields([['Promised update', c.promised ? fmt(c.promised) : 'Not scheduled'], ['Demo update sent', c.sent ? fmt(c.sent) : 'Pending']]) +
    (canEdit() && c.status === 'open' ? '<section class="detail-section"><h3>Customer update</h3>' + form('communication', [
      field('Promised date', dateInput('promised', c.promised)),
      field('Draft message', textarea('draft', message, 'required maxlength="480"'), true),
    ], 'Save draft') + buttons('Mark demo update as sent', 'send-case', (!c.draft || !c.promised || c.sent) ? 'disabled' : '', 'small') + '<p class="caption">Demo action. No message is sent to anyone.</p></section>' : '') +
    (!canEdit() || c.status !== 'open' ? '<p class="note">' + h(message) + '</p>' : '');
}
function audit(c) {
  return '<ul class="timeline">' + events(c).filter(entry => entry.date <= state.asOf).slice().reverse().map(entry => '<li>' + h(entry.text) + '<small>' + h(fmt(entry.date)) + (entry.time ? ' · ' + h(entry.time) + ' IST' : '') + ' · ' + h(entry.actor) + '</small></li>').join('') + '</ul>';
}
function renderDrawer(focusTab = false) {
  const c = getCurrent(state.drawer);
  if (!c) return;
  const drawer = document.getElementById('case-dialog');
  const previousTop = drawer.scrollTop;
  const tabs = [['summary', 'Summary'], ['milestones', 'Milestones'], ['evidence', 'Evidence'], ['communication', 'Customer update'], ['audit', 'Audit history']];
  const tabsHTML = tabs.map(([key, label]) => buttons(label, 'case-tab', 'data-value="' + key + '" aria-pressed="' + (state.caseTab === key) + '"', 'small' + (state.caseTab === key ? ' active' : ''))).join('');
  const panel = { summary: caseSummary, milestones, evidence: evidencePanel, communication, audit }[state.caseTab](c);
  drawer.innerHTML = '<div class="drawer-head"><div class="inline"><span class="badge">' + c.stream + ' obligation</span>' + buttons(icon('cross', 18), 'dismiss', 'aria-label="Close case details"', 'icon-btn') + '</div><h2 id="case-title" tabindex="-1">' + h(c.id) + '</h2><p>' + h(c.company + ' · ' + c.facility) + '</p><div class="drawer-tabs" aria-label="Case views">' + tabsHTML + '</div></div><div class="drawer-body">' + panel + '</div>';
  if (!drawer.open) {
    drawer.showModal();
    drawer.querySelector('#case-title').focus();
  } else if (focusTab) {
    drawer.scrollTop = 0;
    drawer.querySelector('[data-action="case-tab"][aria-pressed="true"]').focus();
  } else {
    drawer.scrollTop = previousTop;
  }
}
function openCase(id, trigger = null) {
  const selected = getCurrent(id);
  if (!selected || selected.opened > state.asOf) return;
  if (trigger) focusTrigger = trigger;
  state.drawer = id;
  state.caseTab = 'summary';
  renderDrawer(true);
}
function update(c, fields, event, text) {
  const time = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date());
  const entry = { date: TODAY, time, type: event, text, actor: roleActors[state.role] };
  saved.patches[c.id] = { ...saved.patches[c.id], ...fields, history: [...c.history, entry] };
  persist();
  render();
  const body = document.querySelector('#case-dialog .drawer-body');
  if (body) {
    const message = document.createElement('p');
    message.className = 'note';
    message.setAttribute('role', 'status');
    message.textContent = text;
    body.prepend(message);
    document.getElementById('case-dialog').scrollTop = 0;
    const tab = document.querySelector('#case-dialog [data-action="case-tab"][aria-pressed="true"]');
    tab?.focus({ preventScroll: true });
  }
  announce(text);
}
function caseError(text) {
  const body = document.querySelector('#case-dialog .drawer-body');
  if (!body) return;
  let message = body.querySelector('[data-error]');
  if (!message) {
    message = document.createElement('p');
    message.dataset.error = 'true';
    message.className = 'banner stale';
    message.setAttribute('role', 'alert');
    body.prepend(message);
  }
  message.textContent = text;
  document.getElementById('case-dialog').scrollTop = 0;
}
function verifyReadiness(c) {
  if (c.evidence !== 'verified' || !c.evidenceReviewer) return 'Record a verified match in the Evidence tab before closing.';
  if (c.stream === 'RC' && !c.numberDate) return 'Record the registration number allotment date in Milestones before closing.';
  if (c.stream === 'ROC' && (!c.chargeDate || !c.fileCompleted || !c.payment || !c.certificateReceived)) return 'Record the confirmed charge date, completed filing, payment and CHG-2 receipt before closing.';
  return '';
}
function dialogConfirm(title, text, action, callback, withReason = false) {
  const dialog = document.getElementById('confirm-dialog');
  const contents = withReason ? field('Reason', input('reason', '', 'maxlength="180" required')) : '';
  dialog.innerHTML = '<form id="confirm-form"><h2 id="confirm-title">' + h(title) + '</h2><p>' + h(text) + '</p>' + contents + '<div class="inline">' + buttons('Cancel', 'cancel-confirm') + '<button type="submit" class="btn primary">' + h(action) + '</button></div></form>';
  confirmAction = callback;
  dialog.showModal();
}
function taskSubmit(c, data) {
  const reason = data.get('reason');
  const [ , , , stage] = reasonMap[reason];
  const action = data.get('action').trim();
  if (!action) return caseError('Enter a next action before saving.');
  const validStage = c.stream === 'RC' && c.numberDate && ['application', 'allocation'].includes(stage) ? c.stage : c.stream === 'ROC' && c.fileCompleted && stage !== 'certificate' ? c.stage : stage;
  const fields = { owner: data.get('owner'), reason, waitingOn: data.get('waitingOn'), action, actionDue: data.get('actionDue') || null,
    stage: validStage, stageSince: validStage === c.stage ? c.stageSince : TODAY, reasonSince: c.reason === reason ? c.reasonSince : TODAY };
  update(c, fields, 'task', 'Task saved · ' + (fields.owner || 'Unassigned') + ' · ' + reasonText(reason) + ' · ' + action);
}
function progressSubmit(c, data) {
  const get = key => data.get(key) || null;
  if (c.stream === 'RC') {
    const submitted = get('submitted'), numberDate = get('numberDate'), cardReceived = get('cardReceived');
    if ((numberDate && (!submitted || numberDate < submitted)) || (cardReceived && (!numberDate || cardReceived < numberDate))) return caseError('Record submission before number allotment and number allotment before card receipt.');
    const stage = numberDate ? c.evidence === 'mismatch' ? 'correction' : 'verification' : submitted ? 'allocation' : 'application';
    const reason = stage === c.stage ? c.reason : { correction: 'mismatch', verification: 'no-proof', allocation: c.route === 'Special number' ? 'special' : 'authority', application: 'rc-unknown' }[stage];
    const changed = stage !== c.stage;
    return update(c, { submitted, numberDate, cardReceived, stage, reason, ...(changed ? { stageSince: TODAY, reasonSince: TODAY, waitingOn: reasonMap[reason][4], action: reasonMap[reason][5] } : {}) }, 'milestone', 'Registration milestones saved.');
  }
  const chargeDate = data.has('chargeDate') ? get('chargeDate') : c.chargeDate;
  const legalNext = data.has('legalNext') ? get('legalNext') : c.legalNext;
  const payment = get('payment'), fileCompleted = get('fileCompleted'), certificateReceived = get('certificateReceived');
  const fileReference = data.get('fileReference').trim();
  if ((fileCompleted && (!payment || !fileReference || payment > fileCompleted || (chargeDate && chargeDate > fileCompleted))) ||
      (certificateReceived && (!fileCompleted || certificateReceived < fileCompleted))) return caseError('Confirm the reference and payment before filing completion, then record certificate receipt on or after completion.');
  const ordinaryDue = chargeDate ? add(chargeDate, 30) : null;
  const stage = fileCompleted ? 'certificate' : !chargeDate ? 'applicability' : fileReference ? (c.stage === 'resubmission' ? 'resubmission' : 'submission') : 'preparing';
  const reason = stage === c.stage ? c.reason : { certificate: 'chg2', applicability: 'charge-date', resubmission: 'asset', submission: 'payment', preparing: 'signatures' }[stage];
  const changed = stage !== c.stage;
  return update(c, { chargeDate, legalNext, payment, fileCompleted, certificateReceived, fileReference, ordinaryDue, milestone: fileCompleted ? null : ordinaryDue, stage, reason, applicability: chargeDate ? 'Applicable in demo' : 'Under review',
    ...(changed ? { stageSince: TODAY, reasonSince: TODAY, waitingOn: reasonMap[reason][4], action: reasonMap[reason][5] } : {}) }, 'milestone', 'Charge filing milestones saved.');
}
function evidenceSubmit(c, data) {
  const result = data.get('outcome');
  const source = data.get('source');
  if (result === 'verified' && !canVerify()) return caseError('Switch to the Legal / Reviewer role to record a verified match.');
  if (result === 'verified' && c.stream === 'RC' && !c.numberDate) return caseError('Record registration number allotment before verifying the financier entry.');
  if (result === 'verified' && c.stream === 'ROC' && !c.certificateReceived) return caseError('Record receipt of CHG-2 before verifying the certificate.');
  if (source === forms.RC.source && saved.outage) {
    return update(c, {}, 'evidence', 'Registry lookup unavailable. Last recorded evidence retained. Use an approved fallback.');
  }
  const output = data.get('observed').trim() || (result === 'verified' ? forms[c.stream].proof : '');
  const newStage = c.stream === 'RC' && result === 'mismatch' && c.numberDate ? 'correction' : c.stream === 'RC' && result === 'verified' && c.stage === 'correction' ? 'verification' : c.stage;
  const changed = newStage !== c.stage;
  const reason = result === 'verified' ? (c.stream === 'RC' ? 'rc-ready' : 'roc-ready') : newStage === 'correction' ? 'mismatch' : c.stream === 'RC' && newStage === 'verification' ? (result === 'unavailable' ? 'lookup' : 'no-proof') : c.reason === 'roc-ready' ? 'chg2' : c.reason;
  const workflow = changed || reason !== c.reason ? {
    stage: newStage, reason, stageSince: changed ? TODAY : c.stageSince, reasonSince: TODAY, waitingOn: reasonMap[reason][4],
    action: result === 'verified' ? 'Review and close the obligation.' : reasonMap[reason][5],
  } : {};
  update(c, { evidence: result, evidenceSource: source, evidenceDate: TODAY, observed: output, evidenceReviewer: canVerify() ? roleActors[state.role] : '', ...workflow }, 'evidence', 'Evidence recorded · ' + outcomeLabel[result] + ' · ' + source);
}
function communicationSubmit(c, data) {
  const draft = data.get('draft').trim(), promised = data.get('promised') || null;
  if (!draft) return caseError('Enter a draft message before saving.');
  update(c, { draft, promised, sent: c.promised !== promised || c.draft !== draft ? null : c.sent }, 'communication', 'Customer update draft saved.');
}
function caseAction(action) {
  const c = getCurrent(state.drawer);
  if (!c || !canEdit()) return;
  if (action === 'lookup-case' && c.status === 'open') {
    const status = saved.outage ? 'Registry lookup unavailable. Last recorded evidence retained. Use an approved fallback.' : 'Simulated registry check completed. Review the fixture outcome before changing evidence.';
    update(c, {}, 'lookup', status);
  }
  if (action === 'send-case' && c.draft && c.promised && c.status === 'open' && !c.sent) update(c, { sent: TODAY }, 'communication', 'Demo update marked as sent.');
  if (!canVerify()) return;
  if (action === 'close-case' && c.status === 'open') {
    const error = verifyReadiness(c);
    if (error) return caseError(error);
    return dialogConfirm('Verify closure', 'The obligation will leave the open queue and its evidence history will remain available.', 'Verify and close', () => {
      update(c, { status: 'closed', stage: 'closed', closure: TODAY, stageSince: TODAY, lastOpenStage: c.stage }, 'close', 'Obligation verified and closed.');
    });
  }
  if (action === 'exclude-case' && c.status === 'open') return dialogConfirm('Exclude obligation', 'Record why this case is outside the workflow scope. Exclusions are tracked separately from verified closures.', 'Exclude obligation', reason => {
    update(c, { status: 'excluded', stage: 'excluded', excludedAt: TODAY, stageSince: TODAY, lastOpenStage: c.stage }, 'exclude', 'Obligation excluded · ' + reason);
  }, true);
  if (action === 'reopen-case' && c.status !== 'open') {
    const reinstate = c.status === 'excluded';
    return dialogConfirm(reinstate ? 'Reinstate obligation' : 'Reopen obligation', 'The case will return to the open queue with its original history.', reinstate ? 'Reinstate obligation' : 'Reopen obligation', reason => {
      update(c, { status: 'open', stage: c.lastOpenStage || (c.stream === 'RC' ? c.numberDate ? 'verification' : 'application' : c.fileCompleted ? 'certificate' : 'preparing'), stageSince: TODAY, closure: null, excludedAt: null, action: reason, actionDue: TODAY },
        reinstate ? 'reinstate' : 'reopen', (reinstate ? 'Obligation reinstated · ' : 'Obligation reopened · ') + reason);
    }, true);
  }
}

function navigate(page, keep = false) {
  if (!nav[page]) return;
  state.page = page;
  state.pageNumber = 1;
  state.sidebarOpen = false;
  if (!keep) {
    state.filters = {};
    if (page === 'queue') state.filters.quick = 'open';
    document.getElementById('global-input').value = '';
  }
  render();
  const heading = document.getElementById('main');
  heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function drillDown(button) {
  const { key, value, target, stream, clean } = button.dataset;
  if (clean) for (const filter of clean.split(',')) delete state.filters[filter];
  if (['quick', 'status'].includes(key)) {
    delete state.filters.quick;
    delete state.filters.status;
    if (value === 'closed') {
      delete state.filters.stage;
      delete state.filters.reason;
    }
  }
  if (!['quick', 'status'].includes(key) && !state.filters.quick && !state.filters.status) state.filters.status = 'open';
  state.filters[key] = value;
  if (stream) {
    if (state.filters.reason && !reasons[stream].some(entry => entry[0] === state.filters.reason)) delete state.filters.reason;
    if (state.filters.stream && state.filters.stream !== stream && key !== 'stage') delete state.filters.stage;
    state.filters.stream = stream;
  }
  else if (scope() && target === 'queue') state.filters.stream = scope();
  navigate(target, true);
}
async function downloadOffline() {
  try {
    const files = ['./index.html', './styles.css', './data.js', './app.js'];
    const [html, css, data, app] = await Promise.all(files.map(async path => {
      const response = await fetch(path);
      if (!response.ok) throw new Error('Could not load ' + path);
      return response.text();
    }));
    const styleOpen = '<' + 'style>', styleClose = '</' + 'style>';
    const scriptOpen = '<' + 'script>', scriptClose = '</' + 'script>';
    const offline = html
      .replace('<link rel="stylesheet" href="./styles.css">', () => styleOpen + css + styleClose)
      .replace(/<script defer src="[^"]+"><\/script>\s*/g, '')
      .replace('</body>', () => scriptOpen + data + scriptClose + scriptOpen + app + scriptClose + '</body>');
    const url = URL.createObjectURL(new Blob([offline], { type: 'text/html' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'MBFSI_Control_Tower_Offline.html';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Offline demo downloaded.');
  } catch {
    announce('The offline copy could not be prepared. Please retry.');
  }
}
function applySearch() {
  const query = document.getElementById('global-input').value.trim();
  if (query && (state.page !== 'queue' || state.filters.search !== query)) {
    state.filters = { search: query };
    state.page = 'queue';
    state.pageNumber = 1;
    state.sidebarOpen = false;
    render();
    window.scrollTo(0, 0);
  } else if (!query && state.filters.search) {
    delete state.filters.search;
    state.pageNumber = 1;
    render();
  }
}
document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, value, key } = control.dataset;
  switch (action) {
    case 'nav': navigate(value); return;
    case 'offline': downloadOffline(); return;
    case 'menu': state.sidebarOpen = !state.sidebarOpen; shell(); return;
    case 'filters': state.moreFilters = !state.moreFilters; render(); document.querySelector('[data-action="filters"]').focus(); return;
    case 'remove-filter': delete state.filters[key]; state.pageNumber = 1; render(); return;
    case 'clear-filters': state.filters = {}; state.pageNumber = 1; render(); return;
    case 'segment': state[key] = value; render(); document.querySelector('[data-action="segment"][data-key="' + key + '"][aria-pressed="true"]')?.focus(); return;
    case 'drill': drillDown(control); return;
    case 'quick': delete state.filters.status; state.filters.quick = value; state.pageNumber = 1; render(); return;
    case 'sort': state.ascending = state.sort === value ? !state.ascending : true; state.sort = value; state.pageNumber = 1; render(); return;
    case 'paginate': state.pageNumber += Number(value); render(); document.getElementById('cases-panel')?.scrollIntoView({ block: 'start' }); return;
    case 'case': openCase(value, control); return;
    case 'related': openCase(value); return;
    case 'dismiss': document.getElementById('case-dialog').close(); return;
    case 'case-tab': state.caseTab = value; renderDrawer(true); return;
    case 'cancel-confirm': document.getElementById('confirm-dialog').close(); return;
    case 'reset': dialogConfirm('Reset demo', 'Restore the original cases, data sources, and local demo settings.', 'Reset demo', () => {
      saved = { patches: {}, outage: false };
      persist();
      state.asOf = TODAY; state.period = '7'; state.reasonStream = 'ROC'; state.trendStream = 'RC';
      state.role = 'Operations'; state.sort = 'priority'; state.ascending = true; state.moreFilters = false;
      state.periodStart = add(TODAY, -6); state.periodEnd = TODAY;
      navigate('overview');
      announce('Demo reset to the starting portfolio.');
    }); return;
    case 'outage': saved.outage = !saved.outage; persist(); render(); announce(saved.outage ? 'Simulated registry outage is active.' : 'Simulated registry feed restored.'); return;
    default: caseAction(action);
  }
});
document.addEventListener('input', event => {
  if (event.target.id !== 'global-input') return;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applySearch, 180);
});
document.addEventListener('change', event => {
  const control = event.target;
  const key = control.dataset.filter;
  if (control.id === 'role') { state.role = control.value; render(); return; }
  if (!key) return;
  const value = control.value;
  if (key === 'asOf') {
    if (!value || value < FIRST_DAY || value > TODAY) return render();
    state.asOf = value;
    state.periodEnd = state.periodEnd > value ? value : state.periodEnd;
    if (state.periodStart > state.periodEnd) state.periodStart = state.periodEnd;
  } else if (key === 'period') {
    state.period = value;
  } else if (key === 'periodStart' || key === 'periodEnd') {
    if (!value || !control.validity.valid) return render();
    state[key] = value;
  } else if (value) {
    state.filters[key] = value;
    if (key === 'stream' && state.filters.reason && !reasons[value].some(entry => entry[0] === state.filters.reason)) delete state.filters.reason;
  } else delete state.filters[key];
  state.pageNumber = 1;
  render();
  document.querySelector('[data-filter="' + key + '"]')?.focus({ preventScroll: true });
});
document.addEventListener('submit', event => {
  const source = event.target;
  event.preventDefault();
  if (source.id === 'global-search') {
    clearTimeout(searchTimer);
    applySearch();
    document.getElementById('main').focus({ preventScroll: true });
    return;
  }
  if (source.id === 'confirm-form') {
    const callback = confirmAction;
    const reason = String(new FormData(source).get('reason') || '').trim();
    if (source.elements.reason && !reason) {
      source.elements.reason.setCustomValidity('Enter a reason.');
      source.elements.reason.reportValidity();
      source.elements.reason.addEventListener('input', () => source.elements.reason.setCustomValidity(''), { once: true });
      return;
    }
    document.getElementById('confirm-dialog').close();
    callback?.(reason);
    return;
  }
  if (!source.dataset.caseForm || !canEdit()) return;
  const c = getCurrent(state.drawer);
  if (!c || c.status !== 'open') return;
  ({ task: taskSubmit, milestone: progressSubmit, evidence: evidenceSubmit, communication: communicationSubmit })[source.dataset.caseForm](c, new FormData(source));
});
document.getElementById('case-dialog').addEventListener('close', () => {
  const id = state.drawer;
  state.drawer = null;
  const trigger = focusTrigger?.isConnected ? focusTrigger : [...document.querySelectorAll('[data-action="case"]')].find(button => button.dataset.value === id);
  (trigger || document.getElementById('main')).focus({ preventScroll: true });
  focusTrigger = null;
});
document.getElementById('confirm-dialog').addEventListener('close', () => {
  confirmAction = null;
});
render();
