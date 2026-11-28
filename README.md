NOISEGUARD  -  Smart Urban Noise Monitoring System   (version 4)
==============================================================

HOW TO OPEN
-----------
1. Unzip the folder.
2. Double-click  index.html  (use Google Chrome or Microsoft Edge).
3. Press "Start Monitoring" and click "Allow" when the browser asks
   for the microphone.
   Weather, place search and fonts need an internet connection.
   Everything else works offline.

   If the microphone does not start when you open the file directly,
   run a tiny local server instead (optional):
       python -m http.server 8000
   and open  http://localhost:8000  in the browser.
link to open site : https://narayan-aaditya.github.io/noiseguard/
FILES IN THIS FOLDER
--------------------
index.html        the page structure
styles.css        colours, layout, light and dark theme, print layout
app.js            microphone monitoring, history, community, demo map
site.js           skyline, location, weather, profile
i18n.js, hi.js    English / Hindi language engine and Hindi words
extras.js         theme, welcome quotes, report, data tools, help page
site-details.js   <<< THE ONLY FILE YOU EDIT: team, guide, help email

HOW TO FILL TEAM AND GUIDE DETAILS
----------------------------------
1. Right-click  site-details.js  ->  Open with  ->  Notepad.
2. Type between the quote marks, for example   name: "Aditya Narayan",
3. Save (Ctrl + S) and refresh the website (F5).
4. The details appear on the About page, in the footer and on the PDF report.
   Empty fields are simply hidden (no heading, no "Updating soon"); filled ones appear.
   Do not delete quote marks, commas or brackets. Make a backup copy first.

PUTTING THE SITE ONLINE (so everyone sees the same details)
-----------------------------------------------------------
The details file is part of the site, so everyone who opens your website
sees what you saved. To make the site live for free you can use GitHub
Pages or Netlify Drop (drag and drop the folder). Whenever you change
site-details.js, upload the folder again. This is your choice and optional.

PDF REPORT
----------
Monitor a session -> Pause -> "Create report"  (or History -> "Report").
In the preview press "Print / Save as PDF" and choose "Save as PDF".
Tick "Background graphics" for the best look.

YOUR DATA
---------
History, profile and posts stay in the visitor's own browser.
History page -> "Your data" lets you download, import or delete everything.

CREDITS
-------
Weather, air quality and place search: Open-Meteo.com (data CC BY 4.0).
Fonts: Google Fonts (Inter, Fraunces, Caveat, Kalam, Noto Sans/Serif Devanagari).
Educational prototype. Estimated levels are not a calibrated sound-level meter.
