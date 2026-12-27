/* LiquidComputerz lead tracking.
   1. Adds "lead_source", "landing_page" and "ad_click_id" to every Web3Forms message,
      so the email says whether the lead came from a Google ad. Works right away.
   2. Tells Google Ads when a form was really sent or a phone number was tapped.
      Stays off until the three values below are filled in from the Google Ads account. */
(function () {
  if (window.lcAdsTracking) return;
  window.lcAdsTracking = true;

  var ADS_ID = '';      // looks like AW-123456789
  var FORM_LABEL = '';  // conversion label for "form sent"
  var CALL_LABEL = '';  // conversion label for "phone number tapped"

  var KEY = 'lc_ad_click', DAYS = 90;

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
  }, true);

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
    window.fetch = function (input) {
      var url = typeof input === 'string' ? input : (input && (input.url || input.href));
      var result = send.apply(this, arguments);
      if (isWeb3(url)) {
        result.then(function (r) {
          return r.clone().json().then(function (j) {
            if (r.status === 200 && j.success) convert(FORM_LABEL);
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
