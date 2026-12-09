const Event = require('../models/Event');
const Notification = require('../models/Notification');

exports.createEvent = async (req, res) => {
    try {
        const event = await Event.create({ ...req.body, createdBy: req.user.id });

        // Auto-Trigger: Create a Notification document for every attendee (and creator if solo event)
        const targetIds = new Set(
            (Array.isArray(event.attendees) ? event.attendees : []).map((id) => String(id))
        );
        if (targetIds.size === 0 && req.user?.id) {
            targetIds.add(String(req.user.id));
        }

        if (targetIds.size > 0) {
            try {
                const notifications = Array.from(targetIds).map((attendeeId) => ({
                    user: attendeeId,
                    title: `New Meeting Scheduled: ${event.title}`,
                    message: `You have been invited to "${event.title}" scheduled at ${event.time || ''}.`,
                    type: 'meeting',
                    isRead: false,
                }));
                await Notification.insertMany(notifications);
            } catch (notifErr) {
                console.error('Failed to auto-create attendee notifications:', notifErr.message);
            }
        }

        const populatedEvent = await Event.findById(event._id)
            .populate('attendees', 'name email')
            .populate('createdBy', 'name');

        res.status(201).json({ success: true, data: populatedEvent || event });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getEvents = async (req, res) => {
    try {
        // Populate attendees so the calendar can show who is invited
        const events = await Event.find()
            .populate('attendees', 'name email')
            .populate('createdBy', 'name')
            .sort({ date: 1 });
        res.status(200).json({ success: true, data: events });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateEvent = async (req, res) => {
    try {
        const event = await Event.findById(req.params.id);
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }

        // Update fields and reset reminderSent to false
        const updateData = {
            ...req.body,
            reminderSent: false,
        };

        const updatedEvent = await Event.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true, returnDocument: 'after', runValidators: true }
        )
            .populate('attendees', 'name email')
            .populate('createdBy', 'name');

        if (updatedEvent && Array.isArray(updatedEvent.attendees) && updatedEvent.attendees.length > 0) {
            try {
                const notifications = updatedEvent.attendees.map((att) => ({
                    user: att._id || att,
                    title: `Meeting Updated: ${updatedEvent.title}`,
                    message: `"${updatedEvent.title}" was updated (${updatedEvent.time || ''}).`,
                    type: 'meeting',
                    isRead: false,
                }));
                await Notification.insertMany(notifications);
            } catch (notifErr) {
                console.error('Failed to notify attendees on event update:', notifErr.message);
            }
        }

        res.status(200).json({ success: true, data: updatedEvent });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteEvent = async (req, res) => {
    try {
        const event = await Event.findById(req.params.id);
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }

        await Event.findByIdAndDelete(req.params.id);
        res.status(200).json({ success: true, message: 'Event deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
