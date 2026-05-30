# Local Site Quick Start

## Site Address

Open the app here:

http://localhost:3000

## Easiest Way To Start

Double-click:

`START_MORNING_MEETING_APP.bat`

Keep the black terminal window open while using the app. Closing that window stops the local website.

## If The Browser Opens Too Early

Wait until the terminal says the app is ready, then refresh the browser page.

## If The Start File Says Packages Are Missing

Open PowerShell in this folder and run:

```powershell
npm.cmd install
```

Then double-click `START_MORNING_MEETING_APP.bat` again.

## Local Admin Login

The Admin password is stored in the `.env` file after:

```text
LOCAL_ADMIN_PASSWORD=
```

This login is for local development only. It should be replaced before online deployment.
