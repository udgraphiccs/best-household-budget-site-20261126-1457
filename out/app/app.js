// HomeLedger app: hash routing, the month picker, and every button and form
// on the site. State lives in Store (localStorage); views only render it.

(function () {
  var S = window.Store;
  var V = window.Views;
  var viewEl = document.getElementById('view');
  var monthSelect = document.getElementById('month-select');
  var currentMonth = '2026-11';
  var txFilter = { category: '', q: '' };

  function buildMonthOptions() {
    monthSelect.innerHTML = S.state.months.map(function (m) {
      return '<option value="' + m + '"' + (m === currentMonth ? ' selected' : '') + '>' +
        S.monthLabel(m) + '</option>';
    }).join('');
  }

  function route() {
    var hash = (location.hash || '#/dashboard').replace(/^#\//, '');
    var name = hash.split('/')[0];
    if (!V[name]) name = 'dashboard';
    document.querySelectorAll('.mainnav a').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === name);
    });
    viewEl.innerHTML = V[name](currentMonth, txFilter);
    drawCharts(name);
    wirePage(name);
  }

  function drawCharts(name) {
    if (name === 'dashboard') {
      var donut = document.getElementById('donut');
      if (donut) {
        var byCat = S.spentByCategory(currentMonth);
        var slices = Object.keys(byCat).map(function (id) {
          var c = S.categoryById(id);
          return { label: c.name, value: byCat[id], color: c.color };
        }).sort(function (a, b) { return b.value - a.value; });
        window.Charts.drawDonut(donut, slices);
      }
    }
    if (name === 'reports') {
      var bars = document.getElementById('bars');
      if (bars) {
        var series = S.state.months.map(function (m) {
          var t = S.totals(m);
          return { label: S.monthLabel(m).split(' ')[0].slice(0, 3), income: t.income, spent: t.spent };
        });
        window.Charts.drawBars(bars, series);
      }
    }
  }

  function wirePage(name) {
    if (name === 'transactions') {
      var form = document.getElementById('tx-form');
      form.addEventListener('submit', onTxSubmit);
      document.getElementById('tx-cancel').addEventListener('click', function () {
        form.reset();
        document.getElementById('tx-id').value = '';
        document.getElementById('tx-submit').textContent = 'Add transaction';
        document.getElementById('tx-cancel').hidden = true;
        document.getElementById('tx-date').value = currentMonth + '-26';
      });
      var search = document.getElementById('tx-search');
      search.addEventListener('input', function () {
        txFilter.q = search.value;
        rerenderKeepFocus('tx-search', search.selectionStart);
      });
      document.getElementById('tx-filter').addEventListener('change', function (e) {
        txFilter.category = e.target.value;
        route();
      });
    }
    if (name === 'budgets') {
      viewEl.querySelectorAll('.budget-form').forEach(function (f) {
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var limit = Number(f.limit.value);
          if (!limit || limit < 0) return;
          var b = S.budgetFor(f.getAttribute('data-category'));
          if (b) { b.limit = Math.round(limit); S.save(); route(); }
        });
      });
    }
    if (name === 'savings') {
      viewEl.querySelectorAll('.goal-form').forEach(function (f) {
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var add = Number(f.add.value);
          if (!add || add <= 0) return;
          var goal = S.state.goals.find(function (g) { return g.id === f.getAttribute('data-id'); });
          if (goal) { goal.saved += Math.round(add); S.save(); route(); }
        });
      });
      document.getElementById('goal-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var name = document.getElementById('goal-name').value.trim();
        var target = Number(document.getElementById('goal-target').value);
        var note = document.getElementById('goal-note').value.trim();
        if (!name || !target || target < 1000) return;
        S.state.goals.push({ id: S.newId('g'), name: name, target: Math.round(target), saved: 0, note: note || 'A new goal.' });
        S.save();
        route();
      });
    }
  }

  function onTxSubmit(e) {
    e.preventDefault();
    var id = document.getElementById('tx-id').value;
    var tx = {
      id: id || S.newId('t'),
      date: document.getElementById('tx-date').value,
      desc: document.getElementById('tx-desc').value.trim(),
      category: document.getElementById('tx-category').value,
      kind: document.getElementById('tx-kind').value,
      amount: Math.round(Number(document.getElementById('tx-amount').value)),
    };
    if (!tx.date || !tx.desc || !tx.amount || tx.amount <= 0) return;
    if (id) {
      var i = S.state.transactions.findIndex(function (t) { return t.id === id; });
      if (i !== -1) S.state.transactions[i] = tx;
    } else {
      S.state.transactions.push(tx);
    }
    if (tx.date.slice(0, 7) !== currentMonth && S.state.months.indexOf(tx.date.slice(0, 7)) === -1) {
      S.state.months.push(tx.date.slice(0, 7));
      S.state.months.sort();
    }
    S.save();
    currentMonth = tx.date.slice(0, 7);
    buildMonthOptions();
    route();
  }

  function rerenderKeepFocus(id, pos) {
    var oldScroll = window.scrollY;
    route();
    var el = document.getElementById(id);
    if (el) {
      el.focus();
      try { el.setSelectionRange(pos, pos); } catch (e) { /* not a text field */ }
    }
    window.scrollTo(0, oldScroll);
  }

  // Clicks on buttons inside the view (edit / delete / mark paid).
  viewEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');

    if (action === 'delete-tx') {
      S.state.transactions = S.state.transactions.filter(function (t) { return t.id !== id; });
      S.save();
      route();
    }
    if (action === 'edit-tx') {
      var t = S.state.transactions.find(function (x) { return x.id === id; });
      if (!t) return;
      document.getElementById('tx-id').value = t.id;
      document.getElementById('tx-date').value = t.date;
      document.getElementById('tx-desc').value = t.desc;
      document.getElementById('tx-category').value = t.category;
      document.getElementById('tx-kind').value = t.kind;
      document.getElementById('tx-amount').value = t.amount;
      document.getElementById('tx-submit').textContent = 'Save changes';
      document.getElementById('tx-cancel').hidden = false;
      document.getElementById('tx-desc').focus();
      window.scrollTo(0, 0);
    }
    if (action === 'pay-bill') {
      S.markBillPaid(id, currentMonth);
      route();
    }
  });

  monthSelect.addEventListener('change', function () {
    currentMonth = monthSelect.value;
    route();
  });
  document.getElementById('prev-month').addEventListener('click', function () {
    stepMonth(-1);
  });
  document.getElementById('next-month').addEventListener('click', function () {
    stepMonth(1);
  });

  function stepMonth(dir) {
    var i = S.state.months.indexOf(currentMonth);
    var next = S.state.months[i + dir];
    if (next) {
      currentMonth = next;
      buildMonthOptions();
      route();
    }
  }

  document.getElementById('reset-data').addEventListener('click', function () {
    if (window.confirm('Restore the sample household data? Your changes will be lost.')) {
      S.reset();
      currentMonth = '2026-11';
      txFilter = { category: '', q: '' };
      buildMonthOptions();
      route();
    }
  });

  buildMonthOptions();
  window.addEventListener('hashchange', route);
  route();
})();
