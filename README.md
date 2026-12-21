# Ticketly

Ticketly is a campus help desk built with the MERN stack. Students can report issues like a broken projector or a Wi-Fi outage and follow up without having to explain the problem again.

![Ticketly home page](docs/screenshots/landing.webp)

## How it works

- Students create a ticket, attach a screenshot if needed and get a tracking ID. They can only see their own tickets.
- The admin reviews the queue, sets the priority and replies to students. Each ticket keeps its messages and status changes together.
- Once the admin marks a ticket as resolved, the student can rate the fix. The admin dashboard shows overdue tickets, average resolution time and ratings.

## Tech stack

The React frontend calls a Node.js and Express API. The server checks permissions and uses Mongoose to store users, tickets and feedback in MongoDB. It uses bcrypt for password hashing and JWTs for sign-in sessions.

## Run locally

Install Node.js 22.17 or later in the 22.x series and MongoDB Community Server. Make sure `mongod` is on your PATH. The app also detects the default Windows installation of MongoDB 8.0.

From the project folder, run these commands in PowerShell.

```powershell
npm.cmd run setup
npm.cmd start
```

Open [Ticketly](http://127.0.0.1:4173) and create a student account. On macOS or Linux, use `npm` instead of `npm.cmd`.

**Save the admin password on the first run.** The terminal displays it only once. The default admin email is `admin@ticketly.local`.

To try both roles, submit a ticket as a student, then sign in as the admin in a private browser window.

## Screenshots

| Student dashboard | Admin dashboard |
| --- | --- |
| ![Student tickets and unread updates](docs/screenshots/student-overview.webp) | ![Admin overview and ticket priorities](docs/screenshots/admin-overview.webp) |

[Sign in](docs/screenshots/sign-in.webp) · [Ticket queue](docs/screenshots/ticket-queue.webp) · [Notifications](docs/screenshots/notifications.webp) · [Analytics](docs/screenshots/analytics.webp)

## Testing

After setup, run these commands from the project folder.

```powershell
npm.cmd --prefix client run build
npm.cmd test
```

The integration test uses a separate local MongoDB instance. It checks login, ticket creation, messages, status updates and feedback. It also checks that one student cannot read another student's attachments or reply to their tickets.

## Limitations

Ticketly supports one admin. Updates can take up to 15 seconds to appear. Category and priority suggestions use simple keyword rules, so the admin may need to adjust the priority.

## Development tools

Codex helped with coding, testing and documentation. No Code0 activities have been verified for this version.
