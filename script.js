const SITE_TITLE = 'Dominic Reichl';
const PAGE_TITLES = {
    '/home.html': SITE_TITLE,
    '/about.html': 'About | ' + SITE_TITLE,
};

// Only same-origin .html fragments may be loaded into the page
function isLocalPage(path) {
    return /^\/[\w\-\/]*\.html$/.test(path) && !path.startsWith('//');
}

// Mark the header link of the page being shown
function updateActiveNav(pageUrl) {
    document.querySelectorAll('.nav-links a').forEach(function (link) {
        if (link.getAttribute('href') === pageUrl) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    });
}

function updateTitle(pageUrl) {
    if (PAGE_TITLES[pageUrl]) {
        document.title = PAGE_TITLES[pageUrl];
        return;
    }
    const heading = document.querySelector('#content h1, #content h2');
    document.title = heading
        ? heading.innerText.replace(/\s+/g, ' ').trim() + ' | ' + SITE_TITLE
        : SITE_TITLE;
}

// Load content via AJAX, falling back to the home page if the page is missing
function loadPage(pageUrl) {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', pageUrl, true);
    xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) {
            return;
        }
        if (xhr.status === 200) {
            document.getElementById('content').innerHTML = xhr.responseText;
            updateTitle(pageUrl);
            updateActiveNav(pageUrl);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (pageUrl !== '/home.html') {
            console.warn(`Page ${pageUrl} not found, loading home page`);
            history.replaceState({ page: '/home.html' }, '', '/home.html');
            loadPage('/home.html');
        }
    };
    xhr.send();
}

// Handle navigation and history state
function navigate(pageUrl) {
    loadPage(pageUrl);
    history.pushState({ page: pageUrl }, '', pageUrl);
}

// Intercept clicks on internal links so they load without a full page refresh.
// Links keep real hrefs, so new tabs, bookmarks, and crawlers still work.
document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
    }
    const link = event.target.closest('a[href]');
    if (!link || link.target) {
        return;
    }
    const path = link.getAttribute('href');
    if (isLocalPage(path)) {
        event.preventDefault();
        navigate(path);
    }
});

// Automatically load appropriate page on initial load
window.onload = function () {
    const currentPath = location.pathname;
    const requestedPage = new URLSearchParams(location.search).get('page');
    let pageUrl;

    if (requestedPage && isLocalPage(requestedPage)) {
        // Redirected here by redirect.js after direct access to a page
        pageUrl = requestedPage;
    } else if (currentPath === '/' || currentPath.endsWith('/index.html') || currentPath === '') {
        pageUrl = '/home.html';
    } else if (currentPath.endsWith('.html')) {
        pageUrl = currentPath;
    } else {
        pageUrl = currentPath.endsWith('/') ? currentPath + 'index.html' : currentPath + '.html';
    }

    loadPage(pageUrl);

    // Replace state for initial load so popstate works correctly
    history.replaceState({ page: pageUrl }, '', pageUrl);
};

// Handle back/forward navigation (popstate event)
window.onpopstate = function (event) {
    loadPage(event.state && event.state.page ? event.state.page : '/home.html');
};

async function runPython() {
    const inputValue = document.getElementById('userInput').value;
    try {
        const response = await fetch('https://dominicreichl.com/llm/run-python', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ input_value: inputValue }),
        });
        const result = await response.json();

        if (response.ok) {
            document.getElementById('result').textContent = result.result;
        } else {
            document.getElementById('result').textContent = result.error;
        }
    } catch (error) {
        document.getElementById('result').textContent = 'Error: ' + error.message;
    }
}
