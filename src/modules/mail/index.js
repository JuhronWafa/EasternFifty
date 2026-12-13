import nodemailer from "nodemailer";

let transporterPromise;

// Pengembangan: akun uji Ethereal dibuat otomatis, email tidak benar-benar
// terkirim tapi bisa dilihat lewat tautan pratinjau di terminal.
// Produksi nanti: ganti dengan SMTP asli lewat variabel SMTP_* di .env.
const getTransporter = () => {
  if (!transporterPromise) {
    transporterPromise = (async () => {
      if (process.env.SMTP_HOST) {
        return nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });
      }
      const account = await nodemailer.createTestAccount();
      return nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: { user: account.user, pass: account.pass },
      });
    })();
  }
  return transporterPromise;
};

export async function sendMail({ to, subject, text, html }) {
  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM || "Eastern Fifty <no-reply@easternfifty.test>",
    to,
    subject,
    text,
    html,
  });
  const preview = nodemailer.getTestMessageUrl(info);
  if (preview) console.log(`Email preview: ${preview}`);
  return info;
}
