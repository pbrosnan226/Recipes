// Grid view of a recipe: ingredients down the side, one column per step. An ingredient's band starts at the first step
// whose text names it with a {key} token and runs to the last step. Nothing is added to the recipe: the grid is derived
// from the saved steps and ingredients only. No requests are made here.
// Browser: window.RecipeGrid. Node: require("./grid.js").
(function (root) {
  // groups: scale().groups; rawSteps: step texts with their {key} tokens, in order
  // Returns { steps: n, rows: [{ key, name, amount, group, start }] }; start is the 0-based first step naming the
  // ingredient, or -1 when no step does (the row then has no band).
  function model(groups, rawSteps) {
    var first = {};
    rawSteps.forEach(function (t, i) {
      String(t).replace(/\{(\w+)\}/g, function (m, key) {
        if (!Object.prototype.hasOwnProperty.call(first, key)) first[key] = i;
        return m;
      });
    });
    var rows = [];
    groups.forEach(function (g) {
      g.rows.forEach(function (x) {
        rows.push({ key: x.key, name: x.name, amount: x.amount, group: g.name, start: Object.prototype.hasOwnProperty.call(first, x.key) ? first[x.key] : -1 });
      });
    });
    return { steps: rawSteps.length, rows: rows };
  }

  // steps: the scaled step texts; label(row) returns the ingredient cell's HTML; esc escapes text.
  function html(m, steps, label, esc) {
    var out = '<table class="rgrid"><thead><tr><th scope="col" class="corner"><span class="sr">Ingredient</span></th>';
    steps.forEach(function (s, i) {
      out += '<th scope="col" class="gstep"><span class="n">' + (i + 1) + "</span><span class=\"t\">" + esc(s) + "</span></th>";
    });
    out += "</tr></thead><tbody>";
    var group = null;
    m.rows.forEach(function (r) {
      if (r.group && r.group !== group) {
        out += '<tr class="ggroup"><th scope="rowgroup" colspan="' + (m.steps + 1) + '">' + esc(r.group) + "</th></tr>";
      }
      group = r.group;
      out += '<tr><th scope="row" class="ging">' + label(r) + "</th>";
      for (var i = 0; i < m.steps; i++) {
        var cls = r.start >= 0 && i >= r.start ? (i === r.start ? "on start" : "on") : "";
        var txt = i === r.start ? '<span class="sr">Added in step ' + (i + 1) + "</span>" : "";
        out += '<td class="' + cls + '">' + txt + "</td>";
      }
      out += "</tr>";
    });
    return out + "</tbody></table>";
  }

  var api = { model: model, html: html };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RecipeGrid = api;
})(typeof window !== "undefined" ? window : this);
