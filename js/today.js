// Puts the sentence of today where the page was built on an earlier day. Runs before the first paint.
// Each place stands between <!--n--> and <!--/n-->; s[n] lists what stands there from which day on. A number in place of the words means:
// the same words as at that step of the list.
// It only looks up day and hour in Berlin. What holds from when on was worked out by build/days.mjs: "2027-01-04", or for the next service,
// which changes after the one of today, "2027-01-03 14:00".
// Called with the places of the first window right behind them, and with all others at the end of the page.
(function (known) {
  var d = new Date().toLocaleString('sv', { timeZone: 'Europe/Berlin' });
  window.kh3Today = function (more) {
    var w = document.createTreeWalker(document.documentElement, 128), s = more ? Object.assign(more, known) : known, c, n, i, t, r, e;
    while ((c = w.nextNode())) {
      n = c.data;
      if (!/^\d+$/.test(n) || !s[n]) continue;
      t = null;
      for (i = 0; i < s[n].length; i++) if (s[n][i][0] <= d) t = s[n][i][1];
      if (typeof t == 'number') t = s[n][t][1];
      for (e = c; e && !(e.nodeType == 8 && e.data == '/' + n); ) e = e.nextSibling;
      if (!e) continue;
      c.data = 'x';
      if (t === null) continue;
      r = document.createRange();
      r.setStartAfter(c);
      r.setEndBefore(e);
      r.deleteContents();
      r.insertNode(r.createContextualFragment(t));
      w.currentNode = c;
    }
  };
})
