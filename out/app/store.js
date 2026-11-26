// HomeLedger store: loads the seed data, keeps every change in localStorage,
// and answers the questions every page asks (totals, per-category spend,
// bills due, goal progress). No network, no cookies — just this file.

(function () {
  var KEY = 'homeledger-v1';
  var seed = window.HOMELEDGER_SEED;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && saved.transactions && saved.budgets) return saved;
      }
    } catch (e) { /* storage unavailable — fall back to the seed */ }
    return clone(seed);
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  var state = load();

  function monthOf(dateStr) { return dateStr.slice(0, 7); }

  function monthTxns(month) {
    return state.transactions.filter(function (t) { return monthOf(t.date) === month; });
  }

  function totals(month) {
    var income = 0, spent = 0;
    monthTxns(month).forEach(function (t) {
      if (t.kind === 'income') income += t.amount;
      else spent += t.amount;
    });
    return { income: income, spent: spent, left: income - spent };
  }

  function spentByCategory(month) {
    var out = {};
    monthTxns(month).forEach(function (t) {
      if (t.kind !== 'expense') return;
      out[t.category] = (out[t.category] || 0) + t.amount;
    });
    return out;
  }

  function categoryById(id) {
    for (var i = 0; i < state.categories.length; i++) {
      if (state.categories[i].id === id) return state.categories[i];
    }
    return { id: id, name: id, color: '#6b7a70' };
  }

  function budgetFor(category) {
    for (var i = 0; i < state.budgets.length; i++) {
      if (state.budgets[i].category === category) return state.budgets[i];
    }
    return null;
  }

  function monthLabel(month) {
    var parts = month.split('-');
    var names = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    return names[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  function fmt(n) {
    return '₦' + Math.round(n).toLocaleString('en-NG');
  }

  function fmtSigned(n) {
    return (n < 0 ? '−₦' : '₦') + Math.abs(Math.round(n)).toLocaleString('en-NG');
  }

  function newId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1000);
  }

  // Bills: a bill counts as paid this month when a transaction in that month
  // matches its name closely enough (same first word and same amount), or
  // when the user tapped "Mark paid" and we recorded it.
  function billPaid(bill, month) {
    if (state.paidBills && state.paidBills[month] && state.paidBills[month].indexOf(bill.id) !== -1) return true;
    return monthTxns(month).some(function (t) {
      return t.kind === 'expense' && t.amount === bill.amount &&
        t.desc.toLowerCase().indexOf(bill.name.split(' ')[0].toLowerCase()) !== -1;
    });
  }

  function markBillPaid(billId, month) {
    state.paidBills = state.paidBills || {};
    state.paidBills[month] = state.paidBills[month] || [];
    if (state.paidBills[month].indexOf(billId) === -1) state.paidBills[month].push(billId);
    save();
  }

  window.Store = {
    state: state,
    save: save,
    load: load,
    monthTxns: monthTxns,
    totals: totals,
    spentByCategory: spentByCategory,
    categoryById: categoryById,
    budgetFor: budgetFor,
    monthLabel: monthLabel,
    fmt: fmt,
    fmtSigned: fmtSigned,
    newId: newId,
    billPaid: billPaid,
    markBillPaid: markBillPaid,
    reset: function () {
      // Replace the contents in place: views read Store.state, so swapping
      // the object itself would leave them looking at the old one.
      var fresh = clone(seed);
      Object.keys(state).forEach(function (k) { delete state[k]; });
      Object.assign(state, fresh);
      save();
    },
  };
})();
