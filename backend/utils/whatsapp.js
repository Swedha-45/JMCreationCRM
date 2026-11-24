/**
 * WhatsApp Notification Automation Module
 * Handles sending WhatsApp message reminders to meeting attendees.
 * Ready for Twilio, Meta WhatsApp Cloud API, or UltraMsg integration.
 * Gracefully logs a mock dispatch if credentials are not configured.
 */

exports.sendWhatsAppReminder = async ({ to, attendeeName, event }) => {
  const recipient = to || 'Attendee';
  const meetingDateStr = event.date
    ? new Date(event.date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const message = `🔔 *Meeting Reminder - JM Creations CRM*\n\nHello *${attendeeName}*,\n\nYour scheduled meeting "*${event.title}*" is starting in *${event.reminderMins || 10} minutes* at *${event.time}* (${meetingDateStr}).\n${event.description ? `\n*Agenda:* ${event.description}\n` : ''}\nPlease join on time!`;

  // 1. If Twilio WhatsApp credentials are provided in .env
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_NUMBER &&
    to
  ) {
    try {
      const twilio = require('twilio')(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );

      const res = await twilio.messages.create({
        from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
        to: `whatsapp:${to.startsWith('+') ? to : `+91${to}`}`,
        body: message,
      });

      console.log(`📱 [WhatsApp Sent via Twilio] SID: ${res.sid} to ${to}`);
      return { success: true, sid: res.sid };
    } catch (err) {
      console.error(`❌ [WhatsApp Twilio Error]:`, err.message);
      // Fall through to mock log
    }
  }

  // 2. Mock Logger (Logs clean formatted message to terminal when WhatsApp API is not yet active)
  console.log('\n====================================================');
  console.log('📱 [WHATSAPP AUTOMATION - MEETING REMINDER]');
  console.log(`To: ${attendeeName} (${recipient})`);
  console.log(`Meeting: "${event.title}"`);
  console.log(`Time: ${event.time} (In ${event.reminderMins || 10} mins)`);
  console.log('Message:');
  console.log(message);
  console.log('====================================================\n');

  return { success: true, mock: true };
};
