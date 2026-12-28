import { getResendClient } from '../config/resend';
import { env } from '../config/env';

interface TaskReminderEmailInput {
  to: string;
  userName: string;
  taskTitle: string;
  dueDate: Date;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[char] ?? char;
  });

export async function sendTaskReminderEmail({
  to,
  userName,
  taskTitle,
  dueDate,
}: TaskReminderEmailInput) {
  if (!env.EMAIL_FROM) {
    throw new Error('EMAIL_FROM is missing');
  }

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(dueDate);

  const { data, error } = await getResendClient().emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: `Reminder: ${taskTitle} is due soon!`,

    html: `
      <div style="font-family: Arial, sans-serif; padding: 24px;">
        <h2>Task Reminder</h2>

        <p>Hello ${escapeHtml(userName)},</p>

        <p>This is a friendly reminder that your task is due soon.</p>

        <h3>${escapeHtml(taskTitle)}</h3>

        <p><strong>Due date:</strong> ${formattedDate}</p>

        <p>Please complete your task on time.</p>

        <p>Regards,<br/>Task Management Team</p>
      </div>
    `,
  });

  if (error) {
    throw new Error(`Resend email failed: ${error.message}`);
  }

  return data;
}
