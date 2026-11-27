(() => {
  // CPR subpages can run in a same-origin iframe inside the installed app.
  let appWindow = window;
  try {
    if (window.top.location.origin === window.location.origin) appWindow = window.top;
  } catch {
    // A cross-origin parent does not establish installed-app mode.
  }

  const installed = appWindow.navigator.standalone === true ||
    appWindow.matchMedia?.("(display-mode: standalone)").matches;
  if (installed) return;

  document.documentElement.hidden = true;
  window.location.replace("/install/");
})();
