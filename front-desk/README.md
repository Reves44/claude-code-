# Front desk

A virtual receptionist you can run for many client companies, in any industry. It has:

- a public website with a live demo for 56 kinds of business and a "get set up" form
- a chat page and a website chat button for each company
- a dashboard for leads, companies and inquiries
- a private page where each client sees only their own leads

The receptionist follows a script and answers from the information you enter. It does not use live AI and does not answer phone calls.

## Run it

You need Node.js 22.13 or newer. There is nothing to install.

```bash
npm start
```

Open http://localhost:3000/#overview and create your account with the setup code printed in the terminal.

## Put it online

Use any host that runs Node or Docker **and gives you a permanent disk**. All data is in one SQLite file in `DATA_DIR`; without a permanent disk, leads are lost when the host restarts. Run one copy of the app.

| Setting | Use |
| --- | --- |
| `DATA_DIR` | Folder on the permanent disk (the Dockerfile uses `/data`) |
| `PORT` | Port to listen on, 3000 by default |
| `SETUP_CODE` | Your own setup code, in place of a random one |
| `SECURE_COOKIES=1` | Set this once the site is on https |
| `TRUST_PROXY=1` | Set this only behind the host's proxy, so rate limits see each visitor |

## Add a client

1. Companies, then Add a company. Choose the industry; the rest is filled in.
2. Check the hours, prices and answers with the client. The receptionist repeats them word for word.
3. Copy the chat link, the button code for their website, and their private client link.
4. For texts or emails about new leads, paste a Zapier or Make webhook link under Notifications. It receives `lead.urgent` and `request.completed` events as JSON.

## Change it

- `public/industries.js`: the industry templates
- `public/engine.js`: the conversation
- `public/core.js`: companies, leads and permissions
- `server.js`: accounts, storage, web server

```bash
npm test
```

`node build-preview.mjs <folder>` writes a browser-only demo with sample data.
