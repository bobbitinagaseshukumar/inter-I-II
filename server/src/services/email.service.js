import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Brevo (Sendinblue) Transactional Email Service
 * Sends transactional notifications, admissions confirmations, and fee receipts.
 */
export const sendTransactionalEmail = async ({
  to,
  subject,
  htmlContent,
  textContent,
  senderName = 'Apex College Admissions',
}) => {
  if (!env.BREVO_API_KEY) {
    logger.warn('BREVO_API_KEY not configured. Simulating email dispatch to: ' + to);
    return { success: true, simulated: true };
  }

  try {
    const recipients = Array.isArray(to)
      ? to.map((email) => ({ email }))
      : [{ email: to }];

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': env.BREVO_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: env.BREVO_SENDER_EMAIL || 'admissions@apexcollege.edu.in',
        },
        to: recipients,
        subject,
        htmlContent: htmlContent || `<p>${textContent || subject}</p>`,
        textContent: textContent || subject,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      logger.error('Brevo API request failed', {
        status: response.status,
        body: errBody,
      });
      return { success: false, error: errBody };
    }

    const data = await response.json();
    logger.info('Email dispatched successfully via Brevo', {
      messageId: data.messageId,
      to,
    });
    return { success: true, messageId: data.messageId };
  } catch (err) {
    logger.error('Error dispatching email via Brevo', { error: err.message });
    return { success: false, error: err.message };
  }
};

export default {
  sendTransactionalEmail,
};
