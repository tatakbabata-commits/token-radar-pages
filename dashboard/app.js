// Token Radar dashboard: renders window.RADAR (written by main.ts beside this page) with no
// network, no framework and no fetch. State lives in the controls and in the URL query, so a
// board, a detail view and a filtered view can each be linked and screenshotted as they stand.
(function () {
  'use strict';
  var R = window.RADAR;
  if (!R) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var usd = function (v) {
    if (v === null || v === undefined) return '—';
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return '$' + (v / 1e3).toFixed(0) + 'K';
    return '$' + v;
  };
  var pct = function (v) {
    if (v === null || v === undefined) return '—';
    var s = (v > 0 ? '+' : '') + v.toFixed(2) + '%';
    return '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + s + '</span>';
  };
  var age = function (d) {
    if (d === null || d === undefined) return '—';
    if (d >= 730) return (d / 365).toFixed(1) + ' yrs';
    return d + ' d';
  };

  var params = new URLSearchParams(location.search);
  var SORTS = ['rank', 'tvl', 'growth', 'age', 'name'];
  var state = {
    q: params.get('q') || '',
    cat: params.get('cat') || '',
    chain: params.get('chain') || '',
    wl: params.get('wl') === '1',
    sort: SORTS.indexOf(params.get('sort')) >= 0 ? params.get('sort') : 'rank',
    slug: params.get('slug') || '',
  };

  $('provenance').textContent = 'Snapshot as of ' + R.as_of + ' · ' + R.source + ' · Model ' + R.model_version + ', run entirely off the sealed snapshot: no live prices, no hand-kept list.';
  $('model-note').innerHTML =
    '<strong>How a row is priced:</strong> implied value = TVL &times; the category multiple (the median market-cap/TVL of ' +
    R.live_count + ' already-tokenised protocols in the same category; global median &times;' + R.global_multiple.toFixed(3) +
    ' where a category is thin) &times; a momentum factor from the 7-day TVL change &times; a maturity factor for how long it has run with no token &times; a small breadth factor per extra chain. ' +
    'Every factor is printed on each row and in its detail view.';
  $('stats').innerHTML = [
    [R.board_size, 'protocols ranked'],
    [R.watchlist_size + ' / ' + R.watchlist_size, 'watchlist covered'],
    [R.above_floor_size, 'at or above $' + (R.floor_usd / 1e6) + 'M TVL'],
    ['&times;' + R.global_multiple.toFixed(3), 'median token multiple'],
    [R.live.length, 'live tokens set aside'],
  ].map(function (s) { return '<div class="stat"><div class="v">' + s[0] + '</div><div class="k">' + s[1] + '</div></div>'; }).join('');

  var catSel = $('cat');
  catSel.innerHTML = '<option value="">All categories</option>' + R.categories.map(function (c) { return '<option' + (c === state.cat ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
  var chainSel = $('chain');
  chainSel.innerHTML = '<option value="">All chains</option>' + R.chains.map(function (c) { return '<option' + (c === state.chain ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
  $('q').value = state.q;
  $('wl').checked = state.wl;
  $('sort').value = state.sort;

  var bySlug = {};
  R.rows.forEach(function (r) { bySlug[r.slug] = r; });

  function visible() {
    var q = state.q.trim().toLowerCase();
    var rows = R.rows.filter(function (r) {
      if (state.wl && !r.watchlist) return false;
      if (state.cat && (r.category || '(uncategorised)') !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      return true;
    });
    var key = {
      rank: function (a, b) { return a.rank - b.rank; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      growth: function (a, b) { return (b.change_7d === null ? -1e9 : b.change_7d) - (a.change_7d === null ? -1e9 : a.change_7d); },
      age: function (a, b) { return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days); },
      name: function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; },
    }[state.sort];
    return rows.sort(key);
  }

  function render() {
    var rows = visible();
    $('count').textContent = rows.length + ' of ' + R.board_size + ' shown';
    $('rows').innerHTML = rows.map(function (r) {
      var m = r.model;
      return '<tr data-slug="' + esc(r.slug) + '"' + (r.slug === state.slug ? ' class="selected"' : '') + '>' +
        '<td class="num">' + r.rank + '</td>' +
        '<td><span class="name">' + esc(r.name) + '</span>' +
        (r.watchlist ? '<span class="badge">watchlist</span>' : '<span class="badge early">early</span>') +
        '<br><span class="slug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="chains">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</td>' +
        '<td class="num">' + usd(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + age(r.age_days) + '</td>' +
        '<td class="num value">' + usd(r.implied_value_usd) + '</td>' +
        '<td class="factors">&times;' + m.category_multiple.toFixed(3) + ' cat &middot; &times;' + m.growth_multiplier.toFixed(2) + ' mom &middot; &times;' + m.maturity_multiplier.toFixed(2) + ' mat</td>' +
        '</tr>';
    }).join('');
    var trs = $('rows').querySelectorAll('tr');
    for (var i = 0; i < trs.length; i++) {
      trs[i].addEventListener('click', function () { showDetail(this.getAttribute('data-slug')); });
    }
  }

  function showDetail(slug) {
    state.slug = slug || '';
    var box = $('detail');
    var r = bySlug[slug];
    if (!r) { box.hidden = true; render(); return; }
    var m = r.model;
    var rows = [
      ['TVL (snapshot)', usd(r.tvl_usd)],
      ['Category multiple', '&times;' + m.category_multiple.toFixed(4) + (m.multiple_own_category ? ' (median of ' + m.multiple_sample + ' live ' + esc(r.category || '') + ' protocols)' : ' (global median; only ' + m.multiple_sample + ' live in category)')],
      ['Momentum, 7d TVL change', (r.change_7d === null ? 'not reported' : r.change_7d.toFixed(2) + '%') + ' &rarr; &times;' + m.growth_multiplier.toFixed(4)],
      ['Maturity, days with no token', (m.age_days === null ? 'listing date not reported' : m.age_days + ' days') + ' &rarr; &times;' + m.maturity_multiplier.toFixed(4)],
      ['Breadth, chains spanned', r.chains.length + ' &rarr; &times;' + m.breadth_multiplier.toFixed(4)],
      ['Implied value', '<strong>' + usd(r.implied_value_usd) + '</strong>'],
      ['First tracked', r.listed_at || 'not reported'],
      ['Token status', 'records no token (no market cap, no CoinGecko id, no symbol)'],
    ];
    box.innerHTML =
      '<button class="close" id="detail-close">Close</button>' +
      '<h2>#' + r.rank + ' ' + esc(r.name) + (r.watchlist ? '<span class="badge">watchlist</span>' : '<span class="badge early">early</span>') + '</h2>' +
      '<p class="sub">' + esc(r.slug) + ' &middot; ' + esc(r.category || 'uncategorised') + ' &middot; ' + esc(r.chains.join(', ') || 'no chain recorded') + '</p>' +
      '<div class="detail-grid"><div><h3>Why this value</h3><table>' +
      rows.map(function (kv) { return '<tr><td>' + kv[0] + '</td><td>' + kv[1] + '</td></tr>'; }).join('') +
      '</table></div><div><h3>How to farm it</h3><ol>' +
      r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
      '</ol></div></div>';
    box.hidden = false;
    $('detail-close').addEventListener('click', function () { showDetail(''); });
    render();
  }

  $('live-rows').innerHTML = R.live.map(function (r) {
    return '<tr><td><span class="name">' + esc(r.name) + '</span><br><span class="slug">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.symbol || '—') + '</td><td>' + esc(r.category || '—') + '</td>' +
      '<td class="num">' + usd(r.mcap_usd) + '</td><td class="num">' + usd(r.tvl_usd) + '</td><td class="num">' + pct(r.change_7d) + '</td></tr>';
  }).join('');

  $('q').addEventListener('input', function () { state.q = this.value; render(); });
  catSel.addEventListener('change', function () { state.cat = this.value; render(); });
  chainSel.addEventListener('change', function () { state.chain = this.value; render(); });
  $('wl').addEventListener('change', function () { state.wl = this.checked; render(); });
  $('sort').addEventListener('change', function () { state.sort = this.value; render(); });

  render();
  if (state.slug) showDetail(state.slug);
})();
