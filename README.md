# DXN landing page

Static landing page (HTML/CSS/JS) for an independent DXN member. Hosted on GitHub Pages.

- `index.html` – the page
- `privacy.html` – privacy policy
- `css/style.css`, `js/main.js` – styles and form logic (set `FORM_ENDPOINT` at the top of `main.js`)
- `apps-script/Code.gs` – Google Apps Script that receives the form, writes to a Google Sheet and emails you
- `assets/img`, `assets/video` – web-optimised images and video
- `tools/` – scripts used to crop/compress the DXN banners and videos (raw files live in `assets/raw/`, not committed)

## Content rules

- No health claims (EU Regulation 1924/2006) and no income claims.
- The DXN logo is not used as this site's brand. The banners are cropped so that their
  marketing text (some of it health claims) does not appear, and the video is cropped below its captions.

## Apps Script setup (short version)

1. Create a Google Sheet. Extensions > Apps Script. Paste `apps-script/Code.gs`. Save.
2. Choose `testSetup` and click Run once. Allow the permissions. You get a test email and a "Leads" tab.
3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Deploy. Copy the URL ending in `/exec`.
4. Paste that URL in `js/main.js` (`const FORM_ENDPOINT = '...'`), commit and push.

After editing `Code.gs` later: Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
The URL stays the same.
