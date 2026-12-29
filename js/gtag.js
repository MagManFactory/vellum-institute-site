// Never send local development or preview traffic to the production property.
(function () {
  const allowed = location.protocol === 'https:' &&
    (location.hostname === 'velluminstitute.org' || location.hostname === 'www.velluminstitute.org');
  if (!allowed) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(){window.dataLayer.push(arguments);};
  gtag('js', new Date());
  gtag('config', 'G-G39VWLZ05D');
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=G-G39VWLZ05D';
  document.head.appendChild(script);
})();
