/**
 * Site content that exists only in the frontend components, not in MongoDB.
 *
 * Kept in sync by hand with:
 *   - Maurisys-Frontend/src/components/FAQ.jsx  (the `faqs` array)
 *   - Maurisys-Frontend/src/components/Footer.jsx  (contact details)
 *   - Maurisys-Frontend/src/pages/Contact.jsx
 *
 * If you edit the FAQ list or contact details on the frontend, update this file
 * and re-index, or the bot will answer from stale copy.
 */

module.exports = [
  {
    key: 'faq-services',
    title: 'What services does Maurisys offer?',
    url: '/#faq',
    text: 'Question: What services does Maurisys offer? Answer: Maurisys offers web and mobile app development, custom software solutions, and IT consulting services. We also provide UI/UX design, security services, and DevOps/cloud support.',
  },
  {
    key: 'faq-timeline',
    title: 'How long does a typical project take?',
    url: '/#faq',
    text: 'Question: How long does a typical project take? Answer: Project timelines vary based on scope and complexity. A basic website typically takes 2-4 weeks, while a full mobile app may take 8-12 weeks. We provide a detailed timeline during the initial consultation.',
  },
  {
    key: 'faq-support',
    title: 'Do you provide post-launch support?',
    url: '/#faq',
    text: 'Question: Do you provide post-launch support? Answer: Yes. We offer ongoing maintenance and support packages to ensure your website, app, or campaigns continue to run smoothly after launch.',
  },
  {
    key: 'faq-quote',
    title: 'How can I get a quote for my project?',
    url: '/contact',
    text: 'Question: How can I get a quote for my project? Answer: Simply reach out through our contact form or call us directly. We offer a free consultation to understand your needs and provide a detailed, customized quote. You can also describe your requirements to this assistant for an indicative estimate.',
  },
  {
    key: 'faq-technologies',
    title: 'What technologies do you work with?',
    url: '/#faq',
    text: 'Question: What technologies do you work with? Answer: Our team is proficient in modern technologies including React, Next.js, Node.js, Express, MongoDB, PostgreSQL, Flutter, React Native, AWS, and many more. We pick the best stack for your specific needs.',
  },
  {
    key: 'faq-international',
    title: 'Do you work with international clients?',
    url: '/#faq',
    text: 'Question: Do you work with international clients? Answer: Absolutely. We work with clients across the globe and have experience adapting to different time zones, cultures, and business requirements.',
  },
  {
    key: 'contact-details',
    title: 'Contact Maurisys',
    url: '/contact',
    text: 'How to contact Maurisys: Email Info@maurisys.com or maurisyssoftware@gmail.com. Phone: +977 9709005491. You can also submit the contact form at /contact and the team will respond. Consultations are free.',
  },
  {
    key: 'company-overview',
    title: 'About Maurisys',
    url: '/about',
    text: 'Maurisys is an IT company providing web development, mobile app development, UI/UX design, SEO optimization, custom software, and IT consulting. The team works with clients in Nepal and internationally, and prices are quoted in Nepalese Rupees (NPR).',
  },
];
