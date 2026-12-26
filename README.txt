MONARCH IMPERIAL – DINING MENUS PAGE

A static page (no database, no backend, no uploads) that shows nine menus as page-turning books:
Island Spice, Imperial Palace, Lanna Thai, Tarka, Kamakura, Capital Tavern (restaurants) and
The Beverage Collection, Dessert Selection, Cake Menu (collections).


FOLDER CONTENTS
- index.html ............ the page
- css/menu.css .......... styles (hotel gold / white / dark-teal branding)
- js/menus.js ........... THE MENU LIST – edit this file to change names, descriptions or PDFs
- js/menu-page.js ....... cards, page-turning viewer, fullscreen, zoom, keyboard controls
- menus/ ................ the nine menu PDFs (web-safe names, e.g. capital-tavern.pdf)
- images/covers/ ........ small cover images for the cards (page 1 of each PDF)
- vendor/ ............... libraries and fonts, hosted locally (no CDNs):
                          PDF.js 6.5.438 (legacy build), PageFlip 2.0.7,
                          Cormorant Garamond + Montserrat fonts. See vendor/VERSIONS.txt.
- _original-pdfs/ ....... backup of the PDFs exactly as supplied. DO NOT upload this folder to the website.


PREVIEW ON YOUR COMPUTER
The menus will not open if you double-click index.html (browsers block PDF loading from file://;
the page shows a message and an "Open PDF" button instead). Run a local web server in this folder, e.g.:
    npx serve .            (Node.js)    then open the address it prints
    python -m http.server  (Python)     then open http://localhost:8000


DEPLOY
1. Upload everything except _original-pdfs/ to the web server, keeping the folder structure.
2. Make sure the server sends these content types (nginx's default mime.types already does):
       .mjs  -> text/javascript        (required – PDF.js will not load otherwise)
       .pdf  -> application/pdf
       .wasm -> application/wasm
3. Link to the page from the website's DINING menu (e.g. "Restaurant Menus").
4. The header/footer links (/#rooms, /#contact …) are placeholders – match them to the live site.

Each menu has its own address that can be shared, e.g.  /dining/menus/#menu/kamakura
The browser Back button closes an open menu.


SECURITY HEADERS (tested)
The page was tested working under this Content Security Policy – no inline scripts, no third-party requests:
    default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self';
    img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline';
    script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'
Plus: X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, X-Frame-Options: SAMEORIGIN.
('wasm-unsafe-eval' lets PDF.js use its WebAssembly image decoders; 'unsafe-inline' for styles is needed by
the page-turn library, which positions pages with inline styles.)


CHANGE OR ADD A MENU
1. Put the PDF in menus/ using a lowercase, hyphenated name (e.g. menus/sunday-brunch.pdf).
2. Add or edit its entry in js/menus.js (copy an existing entry; set pages and sizeMB).
3. Add a cover image to images/covers/ (a JPEG of page 1, about 720 px on the long side).
   Menus with one page open as a zoomable sheet automatically; all others open as a book.


PDF SIZE – HOW THE FILES WERE COMPRESSED
Step 1 (all menus, lossless): the supplied PDFs contained hidden Photoshop/Illustrator editing data
(PieceInfo / private layer data) that no viewer ever displays. It was removed and the files repacked.
Every page was rendered before and after and compared pixel by pixel: identical.

Step 2 (Capital Tavern, Dessert, Cake only – photos re-encoded for screen): large photos were resized to what
the viewer can actually display (max 2600 px on the long side; 3600 px for Capital Tavern, which can be zoomed)
and saved as high-quality JPEG (quality 88). CMYK photos were converted to RGB with the same formula the viewer
uses, so colours match. Text, fonts and vector artwork were not touched. Measured difference on screen:
average colour difference 0.3–2 out of 255 – not visible.
    Capital Tavern  62.5 MB -> 1.9 MB      Dessert Menu  48.9 MB -> 6.3 MB
    Cake Menu       16.3 MB -> 3.2 MB      Tarka          7.2 MB -> 2.2 MB
    Total (all nine menus)  166 MB -> 45 MB
Kamakura (17.4 MB) was left as is: its size comes from vector artwork, not photos.
These web versions are for the website only – keep _original-pdfs/ for printing.
When the design team sends new PDFs, ask them to export with "Preserve Illustrator/Photoshop editing
capabilities" turned OFF – that alone avoids most of the extra size.
