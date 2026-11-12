'use strict';
// Sends email over SMTP when SMTP_HOST, SMTP_USER and SMTP_PASS are set in .env.
// Without them the server runs in DEV MODE: emails are printed to this console and NOT delivered.
let transport = null;
const configured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

async function send(to, subject, text) {
  if (!configured()) {
    console.log(`\n----- [DEV MODE: email NOT sent] -----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n--------------------------------------\n`);
    return 'dev';
  }
  if (!transport) {
    const port = +(process.env.SMTP_PORT || 587);
    transport = require('nodemailer').createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
  return 'sent';
}

module.exports = { send, mode: () => (configured() ? 'smtp' : 'dev') };
