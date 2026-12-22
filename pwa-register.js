(function () {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(function (error) {
      console.warn("Saga Match Adventure could not register its home-screen app shell.", error);
    });
  });
})();
