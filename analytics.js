/* ═══ MERAKINETICS SITE — USAGE ANALYTICS (PostHog), opt-in only ═══
   Off until the visitor taps Allow; the PostHog library is not even downloaded before that.
   Runs only on the hosted site (merakinetics-inc.github.io), never on localhost or inside Claude
   (localStorage mk-analytics-debug=1 runs a dry run locally that logs to the console and sends nothing).
   What is sent: an anonymous device id, browser/OS/screen size, the page path, and which site actions were used
   (configurator buttons, Preorder, Facility Planning Kit, Notify Me, the Wefunder link, opening the Myo app or its start page).
   Never sent: form inputs, page text or titles, query strings, the #fragment, referrers, location (GeoIP is off).
   No session replay, autocapture, heatmaps, console logs, error capture, surveys or feature flags; the SDK build
   used (npm posthog-js, served from vendor/) cannot download extra scripts. Do Not Track and Global Privacy Control are honoured.
   The visitor's choice: localStorage mk-analytics = 'yes' | 'no'. "Analytics settings" in the footer asks again. */
(function () {
  'use strict';
  var CFG = {
    posthogKey: 'phc_sJofVGHhqWgySh2qVESzbsaQdkWFed4WgoZAMV3xVkjP', // PostHog project token: public by design, write-only
    posthogHost: 'https://us.i.posthog.com',
    host: 'merakinetics-inc.github.io'
  };
  // posthog-js installed with npm (package.json) and copied here by `npm run vendor`; served from this site
  var LIB = 'vendor/posthog/array.no-external.js';   // posthog-js 1.455.4
  var LIB_SRI = 'sha384-HtKKUIynp41St17v9R/wgk6wjB259vYQVj4gJrkgNO7phXC1kDyvZkGjJNmiah7y';
  var KEY = 'mk-analytics', DEBUG = 'mk-analytics-debug';
  // the only events the site sends
  var EVENTS = {
    '$pageview': 1, site_opened: 1,
    configurator_auto_arranged: 1, configurator_ai_suggestion_applied: 1, configurator_blueprint_export_requested: 1,
    investment_cta_clicked: 1, preorder_intent_clicked: 1, facility_planning_kit_requested: 1,
    early_access_notification_requested: 1, myo_app_opened: 1, myo_start_opened: 1
  };
  // the only properties that leave the browser; everything else the SDK adds is dropped
  var KEEP = ['token', 'distinct_id', '$device_id', '$session_id', '$window_id', '$insert_id', '$time', '$lib', '$lib_version',
    '$browser', '$browser_version', '$os', '$os_version', '$device_type', '$screen_height', '$screen_width', '$viewport_height',
    '$viewport_width', '$timezone', '$is_identified', '$process_person_profile', '$current_url', '$host', '$pathname',
    '$geoip_disable'];

  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var dry = local && read(DEBUG) === '1';
  var available = !window.claude && (location.hostname === CFG.host || dry);
  var privacySignal = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var ph = null, loading = null, sent = [];

  function scrub(ev) {
    if (!ev || !EVENTS[ev.event]) return null;
    var p = ev.properties || {}, out = {};
    KEEP.forEach(function (k) { if (k in p) out[k] = p[k]; });
    out.$current_url = location.origin + location.pathname;
    out.$host = location.host; out.$pathname = location.pathname;
    out.$geoip_disable = true;
    ev.properties = out;
    delete ev.$set; delete ev.$set_once;
    if (dry) { sent.push(JSON.parse(JSON.stringify(ev))); console.info('[Merakinetics analytics dry run]', ev.event, out); return null; }
    return ev;
  }

  function load() {
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = LIB; s.integrity = LIB_SRI; s.crossOrigin = 'anonymous'; s.async = true;
      s.onload = function () { window.posthog ? res(window.posthog) : rej(new Error('PostHog did not load')); };
      s.onerror = function () { rej(new Error('PostHog could not load')); };
      document.head.appendChild(s);
    }).then(function (lib) {
      lib.init(CFG.posthogKey, {
        api_host: CFG.posthogHost,
        person_profiles: 'identified_only',
        persistence: 'localStorage',
        autocapture: false, capture_pageview: false, capture_pageleave: false, rageclick: false, capture_dead_clicks: false,
        disable_session_recording: true, enable_heatmaps: false, capture_performance: false, capture_exceptions: false,
        enable_recording_console_log: false, disable_surveys: true, disable_external_dependency_loading: true,
        advanced_disable_flags: true, advanced_disable_feature_flags: true, advanced_disable_feature_flags_on_first_load: true,
        mask_all_text: true, mask_all_element_attributes: true, save_referrer: false,
        property_denylist: ['$referrer', '$referring_domain', '$title'],
        before_send: scrub
      });
      ph = lib;
      return lib;
    }).catch(function (e) { loading = null; console.warn('Analytics:', e.message || e); return null; });
    return loading;
  }

  function track(event) {
    if (!ph || !EVENTS[event] || read(KEY) !== 'yes') return;
    ph.capture(event, { $geoip_disable: true });
  }

  function start() {
    if (!available || privacySignal || read(KEY) !== 'yes') return;
    load().then(function (lib) {
      if (!lib) return;
      if (lib.has_opted_out_capturing && lib.has_opted_out_capturing()) lib.opt_in_capturing();
      track('site_opened');
      track('$pageview');
    });
  }
  function stop() {
    if (ph) { try { ph.opt_out_capturing(); ph.reset(); } catch (e) { /* none */ } }
  }
  function set(on) {
    write(KEY, on ? 'yes' : 'no');
    hideAsk();
    if (on) start(); else stop();
  }

  // the one-time ask
  function hideAsk() { var el = document.getElementById('mk-an-ask'); if (el) el.remove(); }
  function showAsk(force) {
    if (!available) return;
    if (!force && (privacySignal || read(KEY))) return;
    hideAsk();
    var el = document.createElement('div');
    el.id = 'mk-an-ask';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Usage analytics');
    if (privacySignal) {
      el.innerHTML = '<p><b>Analytics are off.</b> Your browser asks sites not to track you, so this site sends nothing.</p>' +
        '<div class="mk-an-row"><button type="button" class="mk-an-btn" data-mk-an="close">OK</button></div>';
    } else {
      var on = read(KEY) === 'yes';
      el.innerHTML = '<p><b>Help improve this site?</b> Allow anonymous usage analytics: which pages and buttons get used, so we know what to build next. ' +
        'No form entries, no location, no cross-site tracking.' + (force ? ' Currently <b>' + (on ? 'on' : 'off') + '</b>.' : '') + '</p>' +
        '<div class="mk-an-row"><button type="button" class="mk-an-btn" data-mk-an="allow">Allow</button>' +
        '<button type="button" class="mk-an-btn ghost" data-mk-an="deny">No thanks</button></div>';
    }
    document.body.appendChild(el);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mk-an]');
    if (b) {
      var a = b.getAttribute('data-mk-an');
      if (a === 'allow') set(true); else if (a === 'deny') set(false); else hideAsk();
      return;
    }
    if (e.target.closest('[data-mk-an-settings]')) { e.preventDefault(); showAsk(true); }
  });

  window.mkTrack = track;
  window.mkAnalytics = { available: available, state: function () { return read(KEY); }, sent: sent, dry: dry, ask: showAsk };

  function boot() {
    if (!available) {
      document.querySelectorAll('[data-mk-an-settings]').forEach(function (a) { a.hidden = true; });
      return;
    }
    showAsk(false);
    start();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
