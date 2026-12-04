// Sends the contact-form message to the club's administrator by email (Gmail).
//
// Needs three values in backend/.env (never commit that file):
//   MAIL_USER=<the Gmail address that sends the mail>
//   MAIL_APP_PASSWORD=<a Google "App password", 16 letters - not the normal password>
//   MAIL_TO=<the address that receives the messages>
// If any is missing, or nodemailer is not installed, the message is still saved in the
// database and a warning is printed - the website never breaks because of email.

const TOPIC_LABELS = {
    general: "General",
    membership: "Membership",
    training: "Trainings"
};

let transporter = null;

function getTransporter() {
    if (transporter) return transporter;

    let nodemailer;
    try {
        nodemailer = require("nodemailer");
    } catch {
        console.warn("Email not sent: run 'npm install nodemailer' in the backend folder.");
        return null;
    }

    transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
            user: process.env.MAIL_USER,
            pass: process.env.MAIL_APP_PASSWORD
        }
    });

    return transporter;
}

// Header values must be a single line, or someone could inject extra email headers.
function oneLine(value) {
    return String(value).replace(/[\r\n]+/g, " ").trim().slice(0, 100);
}

async function sendContactEmail({ name, email, topic, text }) {
    const { MAIL_USER, MAIL_APP_PASSWORD, MAIL_TO } = process.env;

    if (!MAIL_USER || !MAIL_APP_PASSWORD || !MAIL_TO) {
        console.warn("Email not sent: MAIL_USER, MAIL_APP_PASSWORD or MAIL_TO is missing in .env.");
        return false;
    }

    const mail = getTransporter();
    if (!mail) return false;

    const safeName = oneLine(name);
    const topicLabel = TOPIC_LABELS[topic] || "General";

    await mail.sendMail({
        from: { name: "Sports Club website", address: MAIL_USER },
        to: MAIL_TO,
        // "Reply" in Gmail goes straight to the person who wrote.
        replyTo: { name: safeName, address: email },
        subject: `[Sports Club] ${topicLabel}: message from ${safeName}`,
        // Plain text only, so nothing the visitor typed can be run as HTML.
        text: [
            "New message from the Sports Club website contact form",
            "",
            `Name:  ${safeName}`,
            `Email: ${email}`,
            `Topic: ${topicLabel}`,
            "",
            "Message:",
            text
        ].join("\n")
    });

    return true;
}

module.exports = { sendContactEmail };