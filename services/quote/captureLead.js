const nodemailer = require('nodemailer');
const Contact = require('../../models/Contact');

/**
 * Turns a chatbot conversation into a lead in the existing Contact inbox.
 *
 * Deliberately reuses Contact rather than introducing a separate "chat leads"
 * collection: the team already works that inbox from the admin Contacts page,
 * and a second place to check is a second place to forget. Chatbot leads are
 * distinguished by `source: 'chatbot'` and carry the quote they were given.
 */

const EMAIL_RE = /^\S+@\S+\.\S+$/;

const notify = async ({ name, email, phone, quote, requirements }) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return;
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false,
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.EMAIL_TO,
      subject: `New chatbot lead: ${quote?.label || 'enquiry'}`,
      html: `
        <h2>New lead from the website assistant</h2>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Phone:</strong> ${phone || 'Not provided'}</p>
        <p><strong>Requirement:</strong> ${requirements || 'Not specified'}</p>
        ${
          quote
            ? `<p><strong>Estimate given:</strong> ${quote.formatted} (${quote.label})<br/>
               <strong>Timeline quoted:</strong> ${quote.timeline || 'n/a'}</p>`
            : ''
        }
        <p style="color:#888;font-size:12px">The visitor was told this is an indicative estimate, subject to consultation.</p>
      `,
    });
  } catch (error) {
    // A failed notification must not lose the lead — it is already saved.
    console.error('Lead notification failed:', error.message);
  }
};

/**
 * @returns {{ok: boolean, message: string, contactId?: string}}
 */
const captureLead = async ({ name, email, phone, requirements, quote }) => {
  if (!name || !String(name).trim()) {
    return { ok: false, message: 'A name is required to save the enquiry.' };
  }
  if (!email || !EMAIL_RE.test(String(email).trim())) {
    return { ok: false, message: 'A valid email address is required.' };
  }

  const contact = await Contact.create({
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    phone: phone ? String(phone).trim() : '',
    subject: quote ? `Quote enquiry — ${quote.label}` : 'Chatbot enquiry',
    message:
      `${requirements || 'Enquiry via website assistant.'}` +
      (quote
        ? `\n\nIndicative estimate given: ${quote.formatted}` +
          (quote.timeline ? ` (${quote.timeline})` : '') +
          (quote.appliedModifiers?.length
            ? `\nIncluding: ${quote.appliedModifiers.join(', ')}`
            : '')
        : ''),
    source: 'chatbot',
    quoteSnapshot: quote
      ? {
          category: quote.category,
          label: quote.label,
          quantity: quote.quantity,
          minTotal: quote.minTotal,
          maxTotal: quote.maxTotal,
          formatted: quote.formatted,
          timeline: quote.timeline,
          appliedModifiers: quote.appliedModifiers || [],
          quotedAt: new Date(),
        }
      : undefined,
  });

  // Fire-and-forget: the visitor should not wait on SMTP.
  notify({ name, email, phone, quote, requirements });

  return {
    ok: true,
    contactId: String(contact._id),
    message: 'Thanks! The team has your details and will be in touch shortly.',
  };
};

module.exports = { captureLead };
