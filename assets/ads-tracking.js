/* LiquidComputerz lead tracking.
   1. Adds "lead_source", "landing_page" and "ad_click_id" to every Web3Forms message,
      so the email says whether the lead came from a Google ad. Works right away.
   2. Shows the business phone line to visitors who came from a Google ad.
   3. Sends a copy of every Web3Forms message to the CRM, which makes the ticket right away.
      "form_id" is in both, so the CRM knows the email is the same message.
   4. Tells Google Ads when a form was really sent or a phone number was tapped.
      The three ADS values below come from Google Ads account 707-971-1982. */
(function () {
  if (window.lcAdsTracking) return;
  window.lcAdsTracking = true;

  var ADS_ID = 'AW-18659371085';      // looks like AW-123456789
  var FORM_LABEL = 'OsIeCL2m6dUdEM3QvcFF';  // conversion label for "form sent"
  var CALL_LABEL = 'STSmCNyC7dUdEM3QvcFF';  // conversion label for "phone number tapped"

  var CRM = 'https://bjdbzuedovdunllxdzip.supabase.co/functions/v1/website-form';

  var KEY = 'lc_ad_click', DAYS = 90, formId = '';

  function newId() {
    try {
      return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    } catch (e) { return ''; }
  }

  // A copy for the CRM. If it fails, nothing is lost: the CRM also reads the email.
  function copyToCrm(body) {
    try {
      var d = typeof body === 'string' ? JSON.parse(body) : Object.fromEntries(body);
      if (!d.form_id || d._gotcha) return;
      delete d.access_key;
      send.call(window, CRM, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).catch(function () {});
    } catch (e) {}
  }

  function read() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY));
      if (v && Date.now() - v.at < DAYS * 864e5) return v;
    } catch (e) {}
    return null;
  }

  var q = new URLSearchParams(location.search), visit = read();
  var id = q.get('gclid') || q.get('gbraid') || q.get('wbraid');
  if (id) {
    visit = { id: id.slice(0, 200), page: location.pathname, at: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(visit)); } catch (e) {}
  }

  function isWeb3(url) { return /^https:\/\/api\.web3forms\.com\/submit/i.test(url || ''); }

  function setField(form, name, value) {
    var el = form.querySelector('input[type="hidden"][name="' + name + '"]');
    if (!el) {
      el = document.createElement('input');
      el.type = 'hidden';
      el.name = name;
      form.appendChild(el);
    }
    el.value = value;
  }

  // Runs before the page's own submit code, so the fields are in the message.
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !isWeb3(form.getAttribute('action'))) return;
    setField(form, 'lead_source', visit ? 'Google ad' : 'Website');
    setField(form, 'landing_page', visit ? visit.page : location.pathname);
    if (visit) setField(form, 'ad_click_id', visit.id);
    formId = formId || newId(); // stays the same when a failed message is sent again
    setField(form, 'form_id', formId);
  }, true);

  // Visitors from a Google ad see the business line used in the ads: (728) 249-2220.
  // Everyone else keeps seeing the number written on the page.
  var AD_TEL = '+17282492220', AD_TEXT = '(728) 249-2220';
  var OLD_TEXT = /\(?561\)?[-. ]*866[-. ]?3035/g;

  function swapNumber(root) {
    root.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
      if (/5618663035$/.test(a.getAttribute('href').replace(/\D/g, ''))) a.setAttribute('href', 'tel:' + AD_TEL);
    });
    var walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = walk.nextNode())) {
      var t = n.nodeValue.replace(OLD_TEXT, AD_TEXT);
      if (t !== n.nodeValue && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) n.nodeValue = t;
    }
  }

  function startSwap() {
    swapNumber(document.body);
    // The header and footer are added to the page later, so look again when it changes.
    new MutationObserver(function () { swapNumber(document.body); })
      .observe(document.body, { childList: true, subtree: true });
  }

  if (visit) {
    if (document.body && document.readyState !== 'loading') startSwap();
    else document.addEventListener('DOMContentLoaded', startSwap);
  }

  function gtag() { window.dataLayer.push(arguments); }

  if (ADS_ID) {
    window.dataLayer = window.dataLayer || [];
    gtag('js', new Date());
    gtag('config', ADS_ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ADS_ID);
    document.head.appendChild(s);
  }

  function convert(label) {
    if (ADS_ID && label) gtag('event', 'conversion', { send_to: ADS_ID + '/' + label });
  }

  // Counts a form only after Web3Forms confirms it was sent.
  var send = window.fetch;
  if (send) {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && (input.url || input.href));
      var result = send.apply(this, arguments);
      if (isWeb3(url)) {
        copyToCrm(init && init.body);
        result.then(function (r) {
          return r.clone().json().then(function (j) {
            if (r.status === 200 && j.success) { formId = ''; convert(FORM_LABEL); }
          });
        }).catch(function () {});
      }
      return result;
    };
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (a) convert(CALL_LABEL);
  }, true);
})();
