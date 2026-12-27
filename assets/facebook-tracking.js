/* LiquidComputerz: Facebook ad tracking, used only on /computer-repair/.
   Remembers which Facebook ad brought the visitor, adds it to the form message,
   and tells the CRM when the phone number is tapped so the call can be matched to the ad.
   No Facebook code runs here and no personal details are sent with a tap. */
(function () {
  var PHONE = '7282492220'; // business number, digits only. Empty = the page shows no phone number.
  var CRM = 'https://bjdbzuedovdunllxdzip.supabase.co/rest/v1/rpc/ad_tap';
  var KEY = 'sb_publishable_-pS_X3w7dvn7j5omc9YkCA_i5VLsVwF'; // public key, safe in a web page

  var STORE = 'lc_fb_ad', DAYS = 30, q = new URLSearchParams(location.search), ad = null;
  function short(v) { return (v || '').replace(/[^A-Za-z0-9 _.,&-]/g, '').slice(0, 100); }
  if (/^(facebook|fb|instagram|ig)$/i.test(q.get('utm_source') || '') || q.get('fbclid')) {
    ad = { campaign: short(q.get('utm_campaign')), name: short(q.get('utm_content')), at: Date.now() };
    try { localStorage.setItem(STORE, JSON.stringify(ad)); } catch (e) {}
  } else {
    try {
      var old = JSON.parse(localStorage.getItem(STORE));
      if (old && Date.now() - old.at < DAYS * 864e5) ad = old;
    } catch (e) {}
  }

  if (/^\d{10}$/.test(PHONE)) {
    var shown = '(' + PHONE.slice(0, 3) + ') ' + PHONE.slice(3, 6) + '-' + PHONE.slice(6);
    document.querySelectorAll('[data-call]').forEach(function (a) {
      a.href = 'tel:+1' + PHONE;
      a.textContent = a.getAttribute('data-call') + shown;
      a.hidden = false;
    });
    document.querySelectorAll('[data-call-row]').forEach(function (p) { p.hidden = false; });
  } else {
    document.getElementById('to-form').classList.add('main');
  }

  function field(form, name, value) {
    var el = form.querySelector('input[type="hidden"][name="' + name + '"]');
    if (!el) { el = document.createElement('input'); el.type = 'hidden'; el.name = name; form.appendChild(el); }
    el.value = value;
  }
  // Runs before the page's own submit code, so the fields are in the message.
  document.addEventListener('submit', function (e) {
    field(e.target, 'lead_source', ad ? 'Facebook ad' : 'Website');
    field(e.target, 'landing_page', location.pathname);
    if (ad) { field(e.target, 'ad_campaign', ad.campaign); field(e.target, 'ad_name', ad.name); }
  }, true);

  var last = 0;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (!a || !ad || Date.now() - last < 60000) return;
    last = Date.now();
    try {
      fetch(CRM, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: KEY },
        body: JSON.stringify({ p_campaign: ad.campaign, p_ad: ad.name }) }).catch(function () {});
    } catch (err) {}
  }, true);
})();
