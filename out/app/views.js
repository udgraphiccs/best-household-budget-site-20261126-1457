// HomeLedger views: one renderer per page. Each returns HTML for the
// current month; app.js drops it into #view and wires the buttons.

(function () {
  var S = window.Store;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function dot(cat) {
    var c = S.categoryById(cat);
    return '<span class="cat-dot" style="background:' + c.color + '"></span>' + esc(c.name);
  }

  function money(n, cls) {
    return '<span class="money' + (cls ? ' ' + cls : '') + '">' + S.fmt(n) + '</span>';
  }

  function pctBar(pct) {
    var cls = pct > 1 ? 'over' : pct > 0.85 ? 'warn' : '';
    var w = Math.min(100, Math.round(pct * 100));
    return '<div class="progress"><span class="' + cls + '" style="width:' + w + '%"></span></div>';
  }

  function statusBadge(pct) {
    if (pct > 1) return '<span class="badge over">Over budget</span>';
    if (pct > 0.85) return '<span class="badge warn">Nearly there</span>';
    return '<span class="badge ok">On track</span>';
  }

  function txRow(t) {
    var c = S.categoryById(t.category);
    var amount = t.kind === 'income'
      ? '<span style="color:var(--green)">+' + S.fmt(t.amount) + '</span>'
      : '<span style="color:var(--red)">−' + S.fmt(t.amount) + '</span>';
    return '<tr>' +
      '<td>' + esc(t.date) + '</td>' +
      '<td>' + esc(t.desc) + '</td>' +
      '<td><span class="cat-dot" style="background:' + c.color + '"></span>' + esc(c.name) + '</td>' +
      '<td class="num">' + amount + '</td>' +
      '<td class="num"><button type="button" class="btn ghost small" data-action="edit-tx" data-id="' + t.id + '">Edit</button> ' +
      '<button type="button" class="btn danger small" data-action="delete-tx" data-id="' + t.id + '">Delete</button></td>' +
      '</tr>';
  }

  // ---------------- Dashboard ----------------
  function dashboard(month) {
    var tot = S.totals(month);
    var byCat = S.spentByCategory(month);
    var rate = tot.income > 0 ? Math.round(((tot.income - tot.spent) / tot.income) * 100) : 0;
    var recent = S.monthTxns(month).slice().sort(function (a, b) {
      return b.date.localeCompare(a.date);
    }).slice(0, 6);

    var slices = Object.keys(byCat).map(function (id) {
      var c = S.categoryById(id);
      return { label: c.name, value: byCat[id], color: c.color };
    }).sort(function (a, b) { return b.value - a.value; });

    var legend = slices.slice(0, 6).map(function (s) {
      return '<li><span class="cat-dot" style="background:' + s.color + '"></span>' +
        esc(s.label) + ' — <strong>' + S.fmt(s.value) + '</strong></li>';
    }).join('');

    var alerts = S.state.budgets.map(function (b) {
      var spent = byCat[b.category] || 0;
      var pct = b.limit > 0 ? spent / b.limit : 0;
      return { b: b, spent: spent, pct: pct };
    }).filter(function (x) { return x.pct > 0.85; })
      .map(function (x) {
        var c = S.categoryById(x.b.category);
        return '<div class="kv"><span>' + esc(c.name) + '</span><span>' +
          S.fmt(x.spent) + ' of ' + S.fmt(x.b.limit) + ' ' + statusBadge(x.pct) + '</span></div>';
      }).join('');

    var unpaid = S.state.bills.filter(function (bill) { return !S.billPaid(bill, month); });
    var unpaidTotal = unpaid.reduce(function (s, b) { return s + b.amount; }, 0);
    var billsHtml = unpaid.length
      ? unpaid.map(function (bill) {
          return '<div class="kv"><span>' + esc(bill.name) + ' <span class="hint">(due ' + bill.dueDay + ' ' + S.monthLabel(month).split(' ')[0] + ')</span></span><strong>' + S.fmt(bill.amount) + '</strong></div>';
        }).join('')
      : '<p class="empty">Every bill for this month is paid. Well done.</p>';

    return '' +
      '<div class="section-head"><h2>' + S.monthLabel(month) + ' at a glance</h2>' +
      '<p class="hint">Income, spending and what is left — for the Okafor household.</p></div>' +
      '<div class="grid three">' +
      '<div class="card"><p class="stat-label">Money in</p>' + money(tot.income, 'in') +
      '<p class="money-note">Salary, catering and freelance work</p></div>' +
      '<div class="card"><p class="stat-label">Money out</p>' + money(tot.spent, 'out') +
      '<p class="money-note">' + S.monthTxns(month).filter(function (t) { return t.kind === 'expense'; }).length + ' expenses this month</p></div>' +
      '<div class="card"><p class="stat-label">Left to save or spend</p>' + money(tot.left, tot.left >= 0 ? 'in' : 'out') +
      '<p class="money-note">Saving ' + rate + '% of income this month</p></div>' +
      '</div>' +
      '<div class="grid two" style="margin-top:1rem">' +
      '<div class="card"><h3>Where the money went</h3>' +
      '<div class="chart-wrap"><canvas id="donut" width="220" height="220" role="img" aria-label="Spending by category"></canvas>' +
      '<ul class="legend">' + (legend || '<li class="empty">No spending yet this month.</li>') + '</ul></div></div>' +
      '<div class="card"><h3>Budget watch</h3>' +
      (alerts || '<p class="empty">No category is close to its limit yet.</p>') +
      '<p style="margin-top:0.8rem"><a href="#/budgets">See all budgets →</a></p></div>' +
      '<div class="card"><h3>Recent spending</h3>' +
      '<table><thead><tr><th>Date</th><th>What</th><th class="num">Amount</th></tr></thead><tbody>' +
      recent.map(function (t) {
        return '<tr><td>' + esc(t.date.slice(5)) + '</td><td>' + esc(t.desc) + '</td><td class="num">' +
          (t.kind === 'income' ? '+' : '−') + S.fmt(t.amount) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p style="margin-top:0.6rem"><a href="#/transactions">All transactions →</a></p></div>' +
      '<div class="card"><h3>Bills still to pay</h3>' + billsHtml +
      '<p class="money-note" style="margin-top:0.6rem">Still to pay this month: <strong>' + S.fmt(unpaidTotal) + '</strong> across ' + unpaid.length + ' bills.</p>' +
      '<p><a href="#/bills">Manage bills →</a></p></div>' +
      '</div>' +
      '<div class="card" style="margin-top:1rem"><h3>Savings goals</h3>' +
      S.state.goals.map(function (g) {
        var p = g.target > 0 ? g.saved / g.target : 0;
        return '<div class="kv"><span>' + esc(g.name) + '</span><span><strong>' + S.fmt(g.saved) + '</strong> of ' + S.fmt(g.target) + ' (' + Math.round(p * 100) + '%)</span></div>';
      }).join('') +
      '<p style="margin-top:0.6rem"><a href="#/savings">Add to a goal →</a></p></div>';
  }

  // ---------------- Transactions ----------------
  function transactions(month, filter) {
    filter = filter || {};
    var list = S.monthTxns(month).slice().sort(function (a, b) {
      return b.date.localeCompare(a.date) || b.desc.localeCompare(a.desc);
    });
    if (filter.category) list = list.filter(function (t) { return t.category === filter.category; });
    if (filter.q) {
      var q = filter.q.toLowerCase();
      list = list.filter(function (t) { return t.desc.toLowerCase().indexOf(q) !== -1; });
    }

    var catOptions = '<option value="">All categories</option>' + S.state.categories.map(function (c) {
      return '<option value="' + c.id + '"' + (filter.category === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');

    var formCats = S.state.categories.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
    }).join('');

    return '' +
      '<div class="section-head"><h2>Transactions — ' + S.monthLabel(month) + '</h2>' +
      '<p class="hint">' + list.length + ' shown · changes save on this device</p></div>' +
      '<div class="card" style="margin-bottom:1rem"><h3>Add a transaction</h3>' +
      '<form id="tx-form" class="inline-form">' +
      '<input type="hidden" id="tx-id" value="">' +
      '<div class="field"><label for="tx-date">Date</label><input id="tx-date" type="date" value="' + month + '-26" required></div>' +
      '<div class="field"><label for="tx-desc">What was it?</label><input id="tx-desc" type="text" placeholder="e.g. Shoprite weekly shop" size="26" required></div>' +
      '<div class="field"><label for="tx-category">Category</label><select id="tx-category">' + formCats + '</select></div>' +
      '<div class="field"><label for="tx-kind">Type</label><select id="tx-kind"><option value="expense">Spending</option><option value="income">Income</option></select></div>' +
      '<div class="field"><label for="tx-amount">Amount (₦)</label><input id="tx-amount" type="number" min="1" step="1" placeholder="10000" required></div>' +
      '<button class="btn" type="submit" id="tx-submit">Add transaction</button>' +
      '<button class="btn ghost" type="button" id="tx-cancel" hidden>Cancel edit</button>' +
      '</form></div>' +
      '<div class="card"><div class="toolbar">' +
      '<input type="search" id="tx-search" placeholder="Search descriptions…" value="' + esc(filter.q || '') + '" aria-label="Search transactions">' +
      '<select id="tx-filter" aria-label="Filter by category">' + catOptions + '</select>' +
      '</div>' +
      (list.length ? '<table><thead><tr><th>Date</th><th>What</th><th>Category</th><th class="num">Amount</th><th class="num">Actions</th></tr></thead><tbody>' +
        list.map(txRow).join('') + '</tbody></table>'
        : '<p class="empty">Nothing matches. Try a different search, or add the first transaction of the month above.</p>') +
      '</div>';
  }

  // ---------------- Budgets ----------------
  function budgets(month) {
    var byCat = S.spentByCategory(month);
    var totalLimit = 0, totalSpent = 0;
    var rows = S.state.budgets.map(function (b) {
      var spent = byCat[b.category] || 0;
      var pct = b.limit > 0 ? spent / b.limit : 0;
      totalLimit += b.limit;
      totalSpent += spent;
      var c = S.categoryById(b.category);
      var left = b.limit - spent;
      return '<div class="card"><div class="goal-head"><h3>' + dot(b.category) + '</h3>' + statusBadge(pct) + '</div>' +
        pctBar(pct) +
        '<div class="kv"><span>Spent</span><strong>' + S.fmt(spent) + '</strong></div>' +
        '<div class="kv"><span>Monthly limit</span><strong>' + S.fmt(b.limit) + '</strong></div>' +
        '<div class="kv"><span>' + (left >= 0 ? 'Left to spend' : 'Over by') + '</span><strong>' + S.fmt(Math.abs(left)) + '</strong></div>' +
        '<form class="form-row budget-form" data-category="' + b.category + '" style="margin-top:0.6rem">' +
        '<div class="field"><label>New monthly limit (₦)</label><input type="number" name="limit" min="0" step="1000" value="' + b.limit + '" required></div>' +
        '<button class="btn small" type="submit">Save limit</button></form></div>';
    }).join('');

    var overall = totalLimit > 0 ? totalSpent / totalLimit : 0;
    return '' +
      '<div class="section-head"><h2>Budgets — ' + S.monthLabel(month) + '</h2>' +
      '<p class="hint">Set a limit per category and watch it fill up as you spend.</p></div>' +
      '<div class="card wide" style="margin-bottom:1rem"><div class="goal-head"><h3>All categories together</h3>' + statusBadge(overall) + '</div>' +
      pctBar(overall) +
      '<p><strong>' + S.fmt(totalSpent) + '</strong> spent of <strong>' + S.fmt(totalLimit) + '</strong> budgeted (' + Math.round(overall * 100) + '%)</p></div>' +
      '<div class="grid two">' + rows + '</div>';
  }

  // ---------------- Bills ----------------
  function bills(month) {
    var rows = S.state.bills.map(function (bill) {
      var paid = S.billPaid(bill, month);
      return '<tr><td>' + esc(bill.name) + (bill.autopay ? ' <span class="badge ok">Autopay</span>' : '') + '</td>' +
        '<td class="num">' + S.fmt(bill.amount) + '</td>' +
        '<td>' + bill.dueDay + ' ' + esc(S.monthLabel(month).split(' ')[0]) + '</td>' +
        '<td>' + (paid ? '<span class="badge paid">Paid</span>' : '<span class="badge due">Due</span>') + '</td>' +
        '<td class="num">' + (paid ? '—' : '<button type="button" class="btn small" data-action="pay-bill" data-id="' + bill.id + '">Mark paid</button>') + '</td></tr>';
    }).join('');
    var unpaid = S.state.bills.filter(function (b) { return !S.billPaid(b, month); });
    var unpaidTotal = unpaid.reduce(function (s, b) { return s + b.amount; }, 0);
    var nextDue = unpaid.slice().sort(function (a, b) { return a.dueDay - b.dueDay; })[0];

    return '' +
      '<div class="section-head"><h2>Bills &amp; upcoming payments</h2>' +
      '<p class="hint">The regular payments for ' + S.monthLabel(month) + '.</p></div>' +
      '<div class="grid three" style="margin-bottom:1rem">' +
      '<div class="card"><p class="stat-label">Still to pay</p>' + money(unpaidTotal, 'out') +
      '<p class="money-note">' + unpaid.length + ' of ' + S.state.bills.length + ' bills unpaid</p></div>' +
      '<div class="card"><p class="stat-label">Next due</p><p class="money small">' +
      (nextDue ? esc(nextDue.name) + ' — ' + nextDue.dueDay + ' ' + esc(S.monthLabel(month).split(' ')[0]) : 'Nothing due') + '</p>' +
      '<p class="money-note">' + (nextDue ? S.fmt(nextDue.amount) : '') + '</p></div>' +
      '<div class="card"><p class="stat-label">Monthly total</p>' + money(S.state.bills.reduce(function (s, b) { return s + b.amount; }, 0)) +
      '<p class="money-note">All regular bills added together</p></div></div>' +
      '<div class="card"><table><thead><tr><th>Bill</th><th class="num">Amount</th><th>Due</th><th>Status</th><th class="num">Action</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<p class="hint" style="margin-top:0.7rem">Marking a bill paid only records it here — paying still happens with your bank or provider.</p></div>';
  }

  // ---------------- Savings ----------------
  function savings(month) {
    var tot = S.totals(month);
    var cards = S.state.goals.map(function (g) {
      var p = g.target > 0 ? g.saved / g.target : 0;
      var left = Math.max(0, g.target - g.saved);
      return '<div class="card"><div class="goal-head"><h3>' + esc(g.name) + '</h3><span class="badge ' + (p >= 1 ? 'ok' : 'warn') + '">' + Math.round(p * 100) + '%</span></div>' +
        '<p class="hint">' + esc(g.note) + '</p>' + pctBar(p) +
        '<div class="kv"><span>Saved</span><strong>' + S.fmt(g.saved) + '</strong></div>' +
        '<div class="kv"><span>Target</span><strong>' + S.fmt(g.target) + '</strong></div>' +
        '<div class="kv"><span>Still to save</span><strong>' + S.fmt(left) + '</strong></div>' +
        '<form class="form-row goal-form" data-id="' + g.id + '" style="margin-top:0.6rem">' +
        '<div class="field"><label>Add money (₦)</label><input type="number" name="add" min="100" step="100" placeholder="20000" required></div>' +
        '<button class="btn small" type="submit">Add to goal</button></form></div>';
    }).join('');

    var totalSaved = S.state.goals.reduce(function (s, g) { return s + g.saved; }, 0);
    var totalTarget = S.state.goals.reduce(function (s, g) { return s + g.target; }, 0);

    return '' +
      '<div class="section-head"><h2>Savings goals</h2>' +
      '<p class="hint">Money set aside for what matters — ' + S.fmt(totalSaved) + ' of ' + S.fmt(totalTarget) + ' across all goals.</p></div>' +
      '<div class="card" style="margin-bottom:1rem"><p><strong>This month you could save ' + S.fmt(Math.max(0, tot.left)) + '.</strong> ' +
      'That is what is left after ' + S.monthLabel(month) + '’s spending. Put some of it towards a goal below.</p></div>' +
      '<div class="grid two">' + cards + '</div>' +
      '<div class="card" style="margin-top:1rem"><h3>Start a new goal</h3>' +
      '<form id="goal-form" class="inline-form">' +
      '<div class="field"><label for="goal-name">Goal name</label><input id="goal-name" type="text" placeholder="e.g. New washing machine" size="26" required></div>' +
      '<div class="field"><label for="goal-target">Target (₦)</label><input id="goal-target" type="number" min="1000" step="1000" placeholder="300000" required></div>' +
      '<div class="field"><label for="goal-note">Why it matters</label><input id="goal-note" type="text" placeholder="e.g. Ours leaks every wash" size="26"></div>' +
      '<button class="btn" type="submit">Add goal</button></form></div>';
  }

  // ---------------- Reports ----------------
  function reports(month) {
    var months = S.state.months;
    var series = months.map(function (m) {
      var t = S.totals(m);
      return { label: S.monthLabel(m).split(' ')[0].slice(0, 3), income: t.income, spent: t.spent };
    });
    var byCat = S.spentByCategory(month);
    var total = Object.keys(byCat).reduce(function (s, k) { return s + byCat[k]; }, 0);
    var rows = Object.keys(byCat).map(function (id) {
      var c = S.categoryById(id);
      return { name: c.name, color: c.color, value: byCat[id], share: total > 0 ? byCat[id] / total : 0 };
    }).sort(function (a, b) { return b.value - a.value; });

    var avgSpent = months.length
      ? Math.round(months.reduce(function (s, m) { return s + S.totals(m).spent; }, 0) / months.length)
      : 0;
    var avgIncome = months.length
      ? Math.round(months.reduce(function (s, m) { return s + S.totals(m).income; }, 0) / months.length)
      : 0;
    var best = rows[0];

    return '' +
      '<div class="section-head"><h2>Reports — ' + S.monthLabel(month) + '</h2>' +
      '<p class="hint">Three months of the household’s money, side by side.</p></div>' +
      '<div class="grid three" style="margin-bottom:1rem">' +
      '<div class="card"><p class="stat-label">Average monthly income</p>' + money(avgIncome, 'in') +
      '<p class="money-note">Across ' + months.length + ' months</p></div>' +
      '<div class="card"><p class="stat-label">Average monthly spending</p>' + money(avgSpent, 'out') +
      '<p class="money-note">Across ' + months.length + ' months</p></div>' +
      '<div class="card"><p class="stat-label">Biggest spend this month</p><p class="money small">' + (best ? esc(best.name) : '—') + '</p>' +
      '<p class="money-note">' + (best ? S.fmt(best.value) + ' · ' + Math.round(best.share * 100) + '% of spending' : '') + '</p></div></div>' +
      '<div class="card" style="margin-bottom:1rem"><h3>Income vs spending, by month</h3>' +
      '<canvas id="bars" width="640" height="280" role="img" aria-label="Income and spending by month"></canvas></div>' +
      '<div class="card"><h3>Spending by category — ' + S.monthLabel(month) + '</h3>' +
      '<table><thead><tr><th>Category</th><th class="num">Spent</th><th class="num">Share</th><th>Of the month</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><span class="cat-dot" style="background:' + r.color + '"></span>' + esc(r.name) + '</td>' +
          '<td class="num">' + S.fmt(r.value) + '</td><td class="num">' + Math.round(r.share * 100) + '%</td>' +
          '<td style="min-width:140px">' + pctBar(r.share) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  window.Views = {
    dashboard: dashboard,
    transactions: transactions,
    budgets: budgets,
    bills: bills,
    savings: savings,
    reports: reports,
    esc: esc,
  };
})();
