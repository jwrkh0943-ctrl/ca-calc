/* Maple STR Lab — Section 67.7 short-term rental calculator.
   Pure engine + DOM wiring. Shared by index.html (EN) and fr.html (FR).
   Rates: CRA 2026 federal and provincial brackets, Revenu Québec 2026, KPMG top-rate table.
   Checked 4 December 2026. */
(function () {
  'use strict';

  var LANG = (document.documentElement.getAttribute('lang') || 'en').slice(0, 2);

  var FED = [[58523, .14], [117045, .205], [181440, .26], [258482, .29], [Infinity, .33]];
  var PROV = {
    BC: [[50363, .056], [100728, .077], [115648, .105], [140430, .1229], [190405, .147], [265545, .168], [Infinity, .205]],
    AB: [[61200, .08], [154259, .10], [185111, .12], [246813, .13], [370220, .14], [Infinity, .15]],
    SK: [[54532, .105], [155805, .125], [Infinity, .145]],
    MB: [[47564, .108], [101200, .1275], [Infinity, .174]],
    ON: [[53891, .0505], [107785, .0915], [150000, .1116], [220000, .1216], [Infinity, .1316]],
    QC: [[54345, .14], [108680, .19], [132245, .24], [Infinity, .2575]],
    NB: [[52333, .094], [104666, .14], [193861, .16], [Infinity, .195]],
    NS: [[30995, .0879], [61991, .1495], [97417, .1667], [157124, .175], [Infinity, .21]],
    PE: [[33928, .095], [65820, .1347], [106890, .166], [142520, .1762], [200000, .19], [Infinity, .20]],
    NL: [[44678, .087], [89354, .145], [159528, .158], [223340, .178], [285319, .198], [570638, .208], [1141275, .213], [Infinity, .218]],
    YT: [[58523, .064], [117045, .09], [181440, .109], [500000, .128], [Infinity, .15]],
    NT: [[53003, .059], [106009, .086], [172346, .122], [Infinity, .1405]],
    NU: [[55801, .04], [111602, .07], [181439, .09], [Infinity, .115]]
  };
  var PROV_NAME = {
    BC: 'British Columbia', AB: 'Alberta', SK: 'Saskatchewan', MB: 'Manitoba', ON: 'Ontario',
    QC: 'Quebec', NB: 'New Brunswick', NS: 'Nova Scotia', PE: 'Prince Edward Island',
    NL: 'Newfoundland and Labrador', YT: 'Yukon', NT: 'Northwest Territories', NU: 'Nunavut'
  };

  var T = {
    en: {
      denied: 'Expenses denied under s 67.7',
      extra: 'Extra tax caused by the denial',
      compliantHint: 'If the unit had been compliant for all {C} nights, the full {A} would have been deductible and the tax would have been {tax} lower. The registration or licence cost you entered is {fee}.',
      nocca: 'CCA is denied for those nights but the undepreciated capital cost is not lost — the denied CCA can be claimed in a later year when the property is compliant, so treat that part as a timing cost, not a permanent one.',
      highB: 'The non-compliant nights exceed the nights rented, so the whole short-term rental portion is denied.',
      zeroC: 'Enter the nights the property was rented as a short-term rental (fewer than 90 consecutive days) to calculate the denial.',
      allGood: 'Fully compliant for every short-term night: no amount is denied, and the whole {A} of expenses and CCA stays deductible. Keep the registration or licence number on the listing and the renewal date in the calendar.',
      marginal: 'Marginal combined rate used: {m}% ({p}). Bracket rates only — Ontario surtax and basic-personal-amount clawbacks can add a point or two.',
      ltnote: 'The long-term comparison assumes a 90+ consecutive-day tenancy, which is outside the s 67.7 definition entirely.',
      breakEven: 'A long-term rent of {r} a month (after {v} weeks vacancy) matches the after-tax result of the short-term rental.',
      impossible: 'At these numbers no long-term rent can match the short-term result — the short-term rental is losing money before tax.'
    },
    fr: {
      denied: 'Dépenses refusées en vertu de l’art. 67.7',
      extra: 'Impôt supplémentaire causé par le refus',
      compliantHint: 'Si le logement avait été conforme pendant les {C} nuits, la totalité de {A} aurait été déductible et l’impôt aurait été inférieur de {tax}. Le permis ou l’enregistrement saisi coûte {fee}.',
      nocca: 'L’ACC est refusée pour ces nuits, mais la fraction non amortie du coût en capital n’est pas perdue : elle pourra être demandée une année ultérieure conforme. Il s’agit d’un coût de report, non d’une perte définitive.',
      highB: 'Les nuits non conformes dépassent les nuits louées : toute la portion location à court terme est refusée.',
      zeroC: 'Indiquez le nombre de nuits louées à court terme (moins de 90 jours consécutifs) pour calculer le refus.',
      allGood: 'Entièrement conforme pour toutes les nuits à court terme : aucun montant n’est refusé et la totalité des {A} de dépenses et d’ACC reste déductible. Conservez le numéro d’enregistrement ou de permis sur l’annonce et la date de renouvellement.',
      marginal: 'Taux marginal combiné retenu : {m} % ({p}). Taux par tranche seulement — la surtaxe de l’Ontario et la réduction du montant personnel de base peuvent ajouter un ou deux points.',
      ltnote: 'La comparaison à long terme suppose un bail de 90 jours consécutifs ou plus, hors du champ de l’art. 67.7.',
      breakEven: 'Un loyer à long terme de {r} $ par mois (après {v} semaines d’inoccupation) égale le résultat après impôt de la location à court terme.',
      impossible: 'À ces chiffres, aucun loyer à long terme ne peut égaler le résultat à court terme — la location à court terme perd de l’argent avant impôt.'
    }
  }[LANG === 'fr' ? 'fr' : 'en'];

  function bracketTax(ti, brackets) {
    var tax = 0, prev = 0;
    for (var i = 0; i < brackets.length; i++) {
      var upTo = brackets[i][0], rate = brackets[i][1];
      if (ti > prev) tax += (Math.min(ti, upTo) - prev) * rate;
      prev = upTo;
      if (ti <= upTo) break;
    }
    return tax;
  }

  function taxAt(ti, province) {
    if (ti <= 0) return 0;
    var fed = bracketTax(ti, FED);
    if (province === 'QC') fed = fed * (1 - 0.165); /* federal abatement for Quebec */
    return fed + bracketTax(ti, PROV[province] || PROV.ON);
  }

  function compute(inp) {
    var C = Math.max(0, inp.strNights || 0);
    var B = Math.min(Math.max(0, inp.nonCompliantNights || 0), C);
    var opex = Math.max(0, inp.operatingExpenses || 0);
    var cca = Math.max(0, inp.ccaClaimed || 0);
    var A = opex + cca;
    var denied = C > 0 ? A * B / C : 0;
    var deniedOpex = C > 0 ? opex * B / C : 0;
    var deniedCca = C > 0 ? cca * B / C : 0;
    var ti = Math.max(0, inp.taxableIncome || 0);
    var province = inp.province || 'BC';

    var taxBase = taxAt(ti, province);
    var extraTax = taxAt(ti + denied, province) - taxBase;
    var marginal = (taxAt(ti + 1000, province) - taxBase) / 1000;

    var gross = Math.max(0, inp.grossRevenue || 0);
    var strTaxable = gross - opex - cca + denied;
    /* Net after tax is profit after tax, not taxable income after tax.
       The denied amount sits inside opex and cca: it is money actually spent but not deductible,
       so it reduces the result once (through the expense) and must not be added back as income. */
    var strProfit = gross - opex - cca;
    var strTax = taxAt(ti + strTaxable, province) - taxBase;
    var strNet = strProfit - strTax;

    var months = 12;
    var vacancy = Math.min(52, Math.max(0, inp.ltVacancyWeeks || 0)) / 52;
    var ltGross = Math.max(0, inp.ltMonthlyRent || 0) * months * (1 - vacancy);
    var ltOpex = Math.max(0, inp.ltExpenses || 0);
    var ltTaxable = ltGross - ltOpex;
    var ltTax = taxAt(ti + ltTaxable, province) - taxBase;
    var ltNet = ltTaxable - ltTax;

    var diff = strNet - ltNet;
    var grossNeeded = strNet > 0 && marginal < 0.999 ? strNet / (1 - marginal) + ltOpex : NaN;
    var beMonthly = isFinite(grossNeeded) && grossNeeded > 0 ? grossNeeded / (months * (1 - vacancy)) : NaN;

    var fee = Math.max(0, inp.registrationCost || 0);
    var recovery = denied * (marginal > 1 ? 1 : marginal);

    return {
      A: A, B: B, C: C, denied: denied, deniedOpex: deniedOpex, deniedCca: deniedCca,
      marginal: marginal, extraTax: extraTax, province: province,
      str: { gross: gross, opex: opex, cca: cca, profit: strProfit, taxable: strTaxable, tax: strTax, net: strNet },
      lt: { gross: ltGross, opex: ltOpex, taxable: ltTaxable, tax: ltTax, net: ltNet },
      diff: diff, breakEvenMonthly: beMonthly, registrationCost: fee, recovery: recovery,
      feeRatio: recovery > 0 ? fee / recovery : Infinity
    };
  }

  /* ---------- DOM ---------- */
  var $ = function (id) { return document.getElementById(id); };
  if (!$('caForm')) { window.CACalc = { compute: compute, taxAt: taxAt, bracketTax: bracketTax }; return; }

  function money(n) {
    var v = Math.round(n);
    var s = Math.abs(v).toLocaleString(LANG === 'fr' ? 'fr-CA' : 'en-CA');
    if (LANG === 'fr') return (v < 0 ? '−' : '') + s + ' $';
    return (v < 0 ? '−' : '') + '$' + s;
  }
  function pct(x) { return (x * 100).toFixed(2) + ' %'; }
  function num(id) { var n = parseFloat($(id).value); return isNaN(n) || n < 0 ? 0 : n; }

  function read() {
    return {
      province: $('province').value,
      taxableIncome: num('taxableIncome'),
      grossRevenue: num('grossRevenue'),
      strNights: num('strNights'),
      nonCompliantNights: num('nonCompliantNights'),
      operatingExpenses: num('operatingExpenses'),
      ccaClaimed: num('ccaClaimed'),
      registrationCost: num('registrationCost'),
      ltMonthlyRent: num('ltMonthlyRent'),
      ltExpenses: num('ltExpenses'),
      ltVacancyWeeks: num('ltVacancyWeeks')
    };
  }

  function fill(template, vars) {
    return template.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
  }

  function render() {
    var inp = read(), c = compute(inp);

    $('bigDenied').textContent = money(c.denied);
    var mir = $('bigDeniedMirror'); if (mir) mir.textContent = money(c.denied);
    $('bigDeniedSub').textContent = fill(T.denied, {}) + ' · ' + c.B + ' / ' + c.C + (LANG === 'fr' ? ' nuits' : ' nights');
    $('pillRate').textContent = pct(c.marginal) + ' ' + (LANG === 'fr' ? 'marginal' : 'marginal');

    $('kExtra').textContent = money(c.extraTax);
    $('kStrNet').textContent = money(c.str.net);
    $('kLtNet').textContent = money(c.lt.net);
    $('kDiff').textContent = money(c.diff);

    $('rGross').textContent = money(c.str.gross);
    $('rOpex').textContent = money(c.str.opex);
    $('rCca').textContent = money(c.str.cca);
    $('rProfit').textContent = money(c.str.profit);
    $('rDenied').textContent = money(c.denied);
    $('rTaxable').textContent = money(c.str.taxable);
    $('rTax').textContent = money(c.str.tax);
    $('rNet').textContent = money(c.str.net);

    $('lGross').textContent = money(c.lt.gross);
    $('lOpex').textContent = money(c.lt.opex);
    $('lTaxable').textContent = money(c.lt.taxable);
    $('lTax').textContent = money(c.lt.tax);
    $('lNet').textContent = money(c.lt.net);
    if ($('lRentNote')) $('lRentNote').textContent = money(inp.ltMonthlyRent) + (LANG === 'fr' ? ' par mois, après inoccupation' : ' a month, after vacancy');

    $('marginalNote').textContent = fill(T.marginal, {m: (c.marginal * 100).toFixed(2), p: PROV_NAME[c.province]});

    var msg;
    if (c.C === 0) msg = T.zeroC;
    else if (inp.nonCompliantNights > c.C) msg = T.highB;
    else if (c.denied < 0.005) msg = fill(T.allGood, {A: money(c.A)});
    else {
      msg = fill(T.compliantHint, {C: c.C, A: money(c.A), tax: money(c.extraTax), fee: money(c.registrationCost)});
    }
    $('fixNote').textContent = msg;
    $('fixNote').className = 'callout ' + (c.denied > 0 ? '' : 'good');
    $('ccaNote').textContent = T.nocca;
    $('ltNote').textContent = T.ltnote;

    if (isFinite(c.breakEvenMonthly) && c.breakEvenMonthly > 0) {
      $('beText').textContent = fill(T.breakEven, {r: money(c.breakEvenMonthly), v: inp.ltVacancyWeeks});
    } else {
      $('beText').textContent = T.impossible;
    }

    window.__last = c;
    return c;
  }

  $('caForm').addEventListener('input', render);
  $('caForm').addEventListener('change', render);
  Array.prototype.forEach.call(document.querySelectorAll('.chips .chip'), function (b) {
    b.addEventListener('click', function () {
      $(b.parentNode.getAttribute('data-target')).value = b.getAttribute('data-v');
      Array.prototype.forEach.call(b.parentNode.children, function (x) { x.classList.remove('is-on'); });
      b.classList.add('is-on'); render();
    });
  });
  var copy = $('copyBtn');
  if (copy) copy.addEventListener('click', function () {
    var c = render();
    var lines = LANG === 'fr'
      ? ['Art. 67.7 — location à court terme', 'Nuits : ' + c.B + ' non conformes sur ' + c.C,
         'Dépenses refusées : ' + money(c.denied), 'Impôt supplémentaire : ' + money(c.extraTax),
         'Résultat court terme après impôt : ' + money(c.str.net), 'Résultat long terme après impôt : ' + money(c.lt.net),
         'Écart : ' + money(c.diff), 'Vérifié le 4 décembre 2026 · rulecalc.io/ca-calc/']
      : ['Section 67.7 — short-term rental', 'Nights: ' + c.B + ' non-compliant of ' + c.C,
         'Expenses denied: ' + money(c.denied), 'Extra tax: ' + money(c.extraTax),
         'STR after-tax result: ' + money(c.str.net), 'Long-term after-tax result: ' + money(c.lt.net),
         'Difference: ' + money(c.diff), 'Checked 4 December 2026 · rulecalc.io/ca-calc/'];
    var text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        copy.textContent = LANG === 'fr' ? 'Copié' : 'Copied';
        setTimeout(function () { copy.textContent = LANG === 'fr' ? 'Copier mes chiffres' : 'Copy my numbers'; }, 1800);
      });
    } else { window.prompt('Copy', text); }
  });

  window.CACalc = { compute: compute, taxAt: taxAt, bracketTax: bracketTax, PROV: PROV };

  var q = new URLSearchParams(location.search);
  ['province','taxableIncome','grossRevenue','strNights','nonCompliantNights','operatingExpenses','ccaClaimed','registrationCost','ltMonthlyRent','ltExpenses','ltVacancyWeeks'].forEach(function (k) {
    if (q.get(k) !== null && $(k)) $(k).value = q.get(k);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.chips .chip'), function (b) {
    if (b.getAttribute('data-v') === $(b.parentNode.getAttribute('data-target')).value) b.classList.add('is-on');
  });
  render();
})();
