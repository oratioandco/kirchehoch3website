// Puts the sentence of today where the page was built on an earlier day. Runs before the first paint.
// Each place stands between <!--n--> and <!--/n-->; s[n] lists what stands there from which day on.
// It only looks up the date in Berlin. What holds on which day was worked out by build/days.mjs.
(function (s) {
  var d = new Date().toLocaleDateString('sv', { timeZone: 'Europe/Berlin' });
  window.kh3Today = function () {
    var w = document.createTreeWalker(document.documentElement, 128), c, n, i, t, r, e;
    while ((c = w.nextNode())) {
      n = c.data;
      if (!/^\d+$/.test(n)) continue;
      t = null;
      for (i = 0; i < s[n].length; i++) if (s[n][i][0] <= d) t = s[n][i][1];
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
