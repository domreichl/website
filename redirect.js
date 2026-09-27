// SPA Redirect Handler
// When a page fragment is opened directly (reload, bookmark, shared link),
// send the visitor to the SPA shell, which loads the requested page.
(function() {
    if (!document.getElementById('content')) {
        window.location.replace('/?page=' + encodeURIComponent(window.location.pathname));
    }
})();
