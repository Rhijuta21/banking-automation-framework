/* ParaBank -- additive UI enhancements (dark mode, overview chart,
   activity export, transfer balance warning). Pure front-end; does not
   touch any form field names/ids/classes the QA automation suite relies
   on, and degrades silently if a given page's hooks aren't present. */
(function () {
  "use strict";

  function initThemeToggle() {
    var btn = document.getElementById("pbThemeToggle");
    if (!btn) return;
    var root = document.documentElement;
    function render() {
      var dark = root.getAttribute("data-pb-theme") === "dark";
      btn.textContent = dark ? "☀ Light mode" : "☽ Dark mode";
    }
    render();
    btn.addEventListener("click", function () {
      var dark = root.getAttribute("data-pb-theme") === "dark";
      if (dark) {
        root.removeAttribute("data-pb-theme");
        localStorage.setItem("pbTheme", "light");
      } else {
        root.setAttribute("data-pb-theme", "dark");
        localStorage.setItem("pbTheme", "dark");
      }
      render();
    });
  }

  function parseAmount(text) {
    var n = parseFloat(String(text).replace(/[^0-9.-]/g, ""));
    return isNaN(n) ? 0 : n;
  }

  function initOverviewChart() {
    var table = document.getElementById("accountTable");
    if (!table) return;
    var rows = table.querySelectorAll("tbody tr");
    if (!rows.length) return;
    var entries = [];
    rows.forEach(function (row) {
      var idLink = row.querySelector("td:first-child a");
      var balanceCell = row.querySelector("td:nth-child(2)");
      if (!idLink || !balanceCell) return;
      entries.push({ label: idLink.textContent.trim(), value: parseAmount(balanceCell.textContent) });
    });
    if (!entries.length) return;

    var max = Math.max.apply(null, entries.map(function (e) { return Math.abs(e.value); })) || 1;
    var card = document.createElement("div");
    card.className = "pb-chart-card";
    var heading = document.createElement("h3");
    heading.textContent = "Balance by account";
    card.appendChild(heading);
    var bars = document.createElement("div");
    bars.className = "pb-chart-bars";
    entries.forEach(function (e) {
      var bar = document.createElement("div");
      bar.className = "pb-chart-bar";
      var fill = document.createElement("div");
      fill.className = "pb-chart-bar-fill";
      fill.style.height = Math.max(3, Math.round((Math.abs(e.value) / max) * 100)) + "%";
      var label = document.createElement("div");
      label.className = "pb-chart-bar-label";
      label.textContent = "#" + e.label;
      bar.appendChild(fill);
      bar.appendChild(label);
      bars.appendChild(bar);
    });
    card.appendChild(bars);
    table.parentNode.insertBefore(card, table);
  }

  function initActivityExport() {
    var table = document.getElementById("transactionTable");
    if (!table) return;
    var row = document.createElement("div");
    row.className = "pb-export-row";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pb-export-btn";
    btn.textContent = "Export CSV";
    btn.addEventListener("click", function () {
      var lines = [];
      table.querySelectorAll("tr").forEach(function (tr) {
        var cells = Array.prototype.slice.call(tr.querySelectorAll("th,td"));
        if (!cells.length) return;
        lines.push(cells.map(function (c) {
          return '"' + c.textContent.trim().replace(/"/g, '""') + '"';
        }).join(","));
      });
      var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "parabank-transactions.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
    row.appendChild(btn);
    table.parentNode.insertBefore(row, table);
  }

  function initTransferWarning() {
    var amountInput = document.getElementById("amount");
    var fromSelect = document.getElementById("fromAccountId");
    if (!amountInput || !fromSelect) return;

    var warning = document.createElement("div");
    warning.className = "pb-balance-warning";
    warning.textContent = "This amount is more than the selected account's available balance.";
    amountInput.parentNode.insertBefore(warning, amountInput.nextSibling);

    function selectedBalance() {
      var opt = fromSelect.options[fromSelect.selectedIndex];
      if (!opt) return null;
      var match = opt.textContent.match(/\$?\s*([\d,]+\.\d{2})/);
      return match ? parseAmount(match[1]) : null;
    }

    function check() {
      var bal = selectedBalance();
      var amt = parseAmount(amountInput.value);
      var show = bal !== null && amt > 0 && amt > bal;
      warning.classList.toggle("pb-visible", show);
    }

    amountInput.addEventListener("input", check);
    fromSelect.addEventListener("change", check);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initThemeToggle();
    initOverviewChart();
    initActivityExport();
    initTransferWarning();
  });
})();
