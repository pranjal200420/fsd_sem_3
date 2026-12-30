import nodemailer from 'nodemailer';
import config from '../config/config.js';

const emailConfigured = Boolean(config.GOOGLE_USER && config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET && config.GOOGLE_REFRESH_TOKEN);

const transporter = emailConfigured
    ? nodemailer.createTransport({
        service: 'gmail',
        auth: {
            type: 'OAuth2',
            user: config.GOOGLE_USER,
            clientId: config.GOOGLE_CLIENT_ID,
            clientSecret: config.GOOGLE_CLIENT_SECRET,
            refreshToken: config.GOOGLE_REFRESH_TOKEN
        }
    })
    : null;

if (transporter) {
    transporter.verify((error) => {
        if (error) console.error('Error connecting to email server:', error);
    });
}

export const sendEmail = async (to, subject, text, html) => {
    if (!transporter) {
        throw new Error('Email is not configured. Add GOOGLE_* variables to .env.');
    }
    try {
        const info = await transporter.sendMail({
            from: `"Your Name" <${config.GOOGLE_USER}>`, // sender address
            to, // list of receivers
            subject, // Subject line
            text, // plain text body
            html, // html body
        });

        console.log('Message sent: %s', info.messageId);
        console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
    } catch (error) {
        console.error('Error sending email:', error);
        throw error;
    }
};

