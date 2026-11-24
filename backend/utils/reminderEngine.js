const cron = require('node-cron');
const Event = require('../models/Event');
require('../models/User'); // Ensure User schema is registered for population
const { sendMeetingReminderEmail } = require('./sendEmail');
const { sendWhatsAppReminder } = require('./whatsapp');

/**
 * Parses event.date (Date/string) and event.time ("HH:mm") into a Date object.
 */
const parseEventDateTime = (event) => {
  if (!event.date || !event.time) return null;

  let dateStr = '';
  if (event.date instanceof Date) {
    const y = event.date.getFullYear();
    const m = String(event.date.getMonth() + 1).padStart(2, '0');
    const d = String(event.date.getDate()).padStart(2, '0');
    dateStr = `${y}-${m}-${d}`;
  } else if (typeof event.date === 'string') {
    dateStr = event.date.split('T')[0];
  }

  const timeParts = event.time.split(':');
  if (timeParts.length < 2) return null;

  const hours = parseInt(timeParts[0], 10);
  const minutes = parseInt(timeParts[1], 10);
  const [year, month, day] = dateStr.split('-').map(Number);

  if (!year || !month || !day || isNaN(hours) || isNaN(minutes)) {
    return null;
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0);
};

/**
 * Checks all upcoming events and sends email + WhatsApp reminders.
 */
const checkAndSendMeetingReminders = async () => {
  try {
    const now = new Date();

    // 1. Fetch all events where reminderSent is false or not yet set
    const events = await Event.find({
      reminderSent: { $ne: true },
    }).populate('attendees', 'name email phone whatsappNumber');

    if (!events || events.length === 0) return;

    for (const event of events) {
      const eventStart = parseEventDateTime(event);
      if (!eventStart) continue;

      const diffMs = eventStart.getTime() - now.getTime();
      const diffMinutes = diffMs / (1000 * 60);
      const reminderMins = Number(event.reminderMins) || 10;

      // Check if event is upcoming and within the reminder window (e.g., within 10 minutes from now)
      if (diffMinutes >= 0 && diffMinutes <= reminderMins) {
        console.log(`\n🔔 [REMINDER TRIGGERED] Meeting "${event.title}" is in ~${Math.round(diffMinutes)} mins.`);

        // --- 1. Loop through Registered Attendees (Users) ---
        const attendees = Array.isArray(event.attendees) ? event.attendees : [];
        for (const attendee of attendees) {
          const attendeeName = attendee.name || 'Team Member';
          const attendeeEmail = attendee.email;
          const attendeePhone = attendee.whatsappNumber || attendee.phone || '';

          // A. Send Email Reminder
          if (attendeeEmail) {
            try {
              await sendMeetingReminderEmail(attendee, event);
              console.log(`📧 Email reminder sent to ${attendeeName} (${attendeeEmail})`);
            } catch (emailErr) {
              console.error(`❌ Email reminder failed for ${attendeeEmail}:`, emailErr.message);
            }
          }

          // B. Trigger WhatsApp Automation
          if (attendeePhone) {
            try {
              await sendWhatsAppReminder({
                to: attendeePhone,
                attendeeName,
                event,
              });
            } catch (waErr) {
              console.error(`❌ WhatsApp reminder failed for ${attendeeName}:`, waErr.message);
            }
          }
        }

        // --- 2. Loop through Manual External Guests ---
        const guestDetails = Array.isArray(event.guestDetails) ? event.guestDetails : [];
        for (const guest of guestDetails) {
          const guestName = guest.name || 'Guest';
          const guestEmail = guest.email;
          const guestPhone = guest.phone || '';

          // A. Send Email Reminder to Guest
          if (guestEmail) {
            try {
              await sendMeetingReminderEmail({ name: guestName, email: guestEmail }, event);
              console.log(`📧 External guest email reminder sent to ${guestName} (${guestEmail})`);
            } catch (emailErr) {
              console.error(`❌ External guest email reminder failed for ${guestEmail}:`, emailErr.message);
            }
          }

          // B. Trigger WhatsApp Automation to Guest
          if (guestPhone) {
            try {
              await sendWhatsAppReminder({
                to: guestPhone,
                attendeeName: guestName,
                event,
              });
              console.log(`📱 External guest WhatsApp reminder sent to ${guestName} (${guestPhone})`);
            } catch (waErr) {
              console.error(`❌ External guest WhatsApp reminder failed for ${guestName}:`, waErr.message);
            }
          }
        }

        // Mark event as reminderSent = true to avoid duplicate alerts
        event.reminderSent = true;
        await event.save();
        console.log(`✅ [Event Updated] "${event.title}" reminderSent marked as true.\n`);
      }
    }
  } catch (error) {
    console.error('❌ Error running meeting reminder engine:', error.message);
  }
};

/**
 * Initializes the cron scheduler running every minute.
 */
const initReminderEngine = () => {
  console.log('⏰ Meeting Reminder Automation Engine initialized (cron: every minute)');

  // Run every minute: * * * * *
  cron.schedule('* * * * *', async () => {
    await checkAndSendMeetingReminders();
  });
};

module.exports = {
  initReminderEngine,
  checkAndSendMeetingReminders,
};
