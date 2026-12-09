import { useState, useEffect, useMemo } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import themePlugin from '@fullcalendar/react/themes/classic';

// CSS for v7
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import '@fullcalendar/react/themes/classic/palette.css';

import api from '../../api/axios';
import {
  Calendar as CalendarIcon,
  Plus,
  X,
  Users,
  Clock,
  AlertCircle,
  Loader2,
  Trash2,
  Edit3,
  Mail,
  Phone,
  Bell
} from 'lucide-react';

const Calendar = () => {
  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [interns, setInterns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form Modal State (Create / Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: '',
    time: '',
    reminderMins: 10,
    attendees: []
  });
  const [tempGuests, setTempGuests] = useState([]);
  const [guestInput, setGuestInput] = useState({ name: '', email: '', phone: '' });

  // View Event Modal State
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch all data on mount
  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    setError('');
    try {
      const [eventsRes, tasksRes, attendanceRes, internsRes] = await Promise.all([
        api.get('/events').catch(() => ({ data: { data: [] } })),
        api.get('/tasks').catch(() => ({ data: { data: [] } })),
        api.get('/attendance/all').catch(() => ({ data: { data: [] } })),
        api.get('/users?role=intern').catch(() => ({ data: { data: [] } }))
      ]);

      setEvents(eventsRes.data.data || []);
      setTasks(tasksRes.data.data || []);
      setAttendance(attendanceRes.data.data || []);
      setInterns(internsRes.data.data || []);
    } catch (err) {
      setError('Failed to load calendar data.');
    } finally {
      setLoading(false);
    }
  };

  // Merge all data into FullCalendar format
  const calendarEvents = useMemo(() => {
    const formatted = [];

    // 1. Manual Events (Teal)
    events.forEach((ev) => {
      formatted.push({
        id: `ev-${ev._id}`,
        title: ev.title,
        start: `${ev.date ? ev.date.split('T')[0] : ''}T${ev.time}:00`,
        backgroundColor: '#14B8A6',
        borderColor: '#0d9488',
        extendedProps: {
          type: 'Meeting',
          description: ev.description,
          attendees: ev.attendees,
          guestDetails: ev.guestDetails,
          eventData: ev
        }
      });
    });

    // 2. Tasks (Purple)
    tasks.forEach((task) => {
      if (task.dueDate) {
        formatted.push({
          id: `task-${task._id}`,
          title: `Task: ${task.title}`,
          start: task.dueDate,
          allDay: true,
          backgroundColor: '#6366F1',
          borderColor: '#4f46e5',
          extendedProps: {
            type: 'Task Deadline',
            description: task.description,
            taskData: task
          }
        });
      }
    });

    // 3. Attendance (Green)
    attendance.forEach((att) => {
      if (att.date) {
        formatted.push({
          id: `att-${att._id}`,
          title: `Attendance: ${att.user?.name || 'User'}`,
          start: att.date,
          allDay: true,
          backgroundColor: '#10B981',
          borderColor: '#059669',
          extendedProps: {
            type: 'Attendance',
            attendanceData: att
          }
        });
      }
    });

    return formatted;
  }, [events, tasks, attendance]);

  const resetForm = () => {
    setFormData({ title: '', description: '', date: '', time: '', reminderMins: 10, attendees: [] });
    setTempGuests([]);
    setGuestInput({ name: '', email: '', phone: '' });
    setEditingEventId(null);
    setIsModalOpen(false);
  };

  const handleAddGuest = (e) => {
    if (e) e.preventDefault();
    if (!guestInput.name.trim() && !guestInput.email.trim() && !guestInput.phone.trim()) {
      return;
    }
    setTempGuests(prev => [
      ...prev,
      {
        name: guestInput.name.trim(),
        email: guestInput.email.trim(),
        phone: guestInput.phone.trim()
      }
    ]);
    setGuestInput({ name: '', email: '', phone: '' });
  };

  const handleRemoveGuest = (indexToRemove) => {
    setTempGuests(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Submit Handler for Create AND Edit
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const dateTimeString = `${formData.date}T${formData.time}:00.000Z`;
      const payload = {
        ...formData,
        date: dateTimeString,
        guestDetails: tempGuests
      };

      if (editingEventId) {
        // Edit existing event
        await api.put(`/events/${editingEventId}`, payload);
      } else {
        // Create new event
        await api.post('/events', payload);
      }

      resetForm();
      fetchAllData(); // Refresh calendar
    } catch (err) {
      setError(err.response?.data?.message || `Failed to ${editingEventId ? 'update' : 'create'} event.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAttendeeToggle = (internId) => {
    setFormData(prev => ({
      ...prev,
      attendees: prev.attendees.includes(internId)
        ? prev.attendees.filter(id => id !== internId)
        : [...prev.attendees, internId]
    }));
  };

  // Handle clicking on an event in FullCalendar
  const handleEventClick = (info) => {
    const { type, eventData, description } = info.event.extendedProps;
    if (type === 'Meeting' && eventData) {
      setSelectedEvent({
        ...eventData,
        type: 'Meeting',
      });
      setIsViewModalOpen(true);
    } else {
      // Non-meeting view (Task / Attendance)
      setSelectedEvent({
        title: info.event.title,
        type,
        startStr: info.event.startStr,
        description: description || 'No extra details available.',
        isNonMeeting: true,
      });
      setIsViewModalOpen(true);
    }
  };

  // Handle opening Edit modal from View modal
  const handleOpenEdit = (event) => {
    setEditingEventId(event._id);

    let formattedDate = '';
    if (event.date) {
      formattedDate = typeof event.date === 'string'
        ? event.date.split('T')[0]
        : new Date(event.date).toISOString().split('T')[0];
    }

    setFormData({
      title: event.title || '',
      description: event.description || '',
      date: formattedDate,
      time: event.time || '',
      reminderMins: event.reminderMins || 10,
      attendees: (event.attendees || []).map(a => typeof a === 'object' && a._id ? a._id : a),
    });

    setTempGuests(Array.isArray(event.guestDetails) ? [...event.guestDetails] : []);
    setGuestInput({ name: '', email: '', phone: '' });

    setIsViewModalOpen(false);
    setIsModalOpen(true);
  };

  // Handle Deleting an event
  const handleDeleteEvent = async (eventId) => {
    if (!window.confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
      return;
    }

    setIsDeleting(true);
    try {
      await api.delete(`/events/${eventId}`);
      setIsViewModalOpen(false);
      setSelectedEvent(null);
      fetchAllData(); // Refresh calendar
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete event.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <CalendarIcon className="text-primary" size={28} /> Workspace Calendar
          </h1>
          <p className="text-sm text-gray-400 mt-1">Unified view of Meetings, Task Deadlines, and Attendance.</p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-medium bg-surface p-2.5 sm:p-3 rounded-xl border border-border">
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#14B8A6]"></span> Meetings</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#6366F1]"></span> Tasks</div>
          <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#10B981]"></span> Attendance</div>
        </div>

        <button
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white font-medium text-sm rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all cursor-pointer"
        >
          <Plus size={18} /> Create Event
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} /> {error}
          </div>
          <button onClick={() => setError('')} className="text-red-400 hover:text-white"><X size={16} /></button>
        </div>
      )}

      {/* Calendar Container */}
      <div className="bg-surface border border-border rounded-2xl p-3 sm:p-6 shadow-xl calendar-dark-theme overflow-x-auto">
        {loading ? (
          <div className="h-96 flex items-center justify-center text-primary">
            <Loader2 className="animate-spin" size={32} />
          </div>
        ) : (
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, themePlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay'
            }}
            events={calendarEvents}
            editable={true}
            selectable={true}
            height="auto"
            eventClick={handleEventClick}
          />
        )}
      </div>

      {/* 1. View Event Modal */}
      {isViewModalOpen && selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-surface border border-border w-full max-w-lg rounded-2xl shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-5 border-b border-border sticky top-0 bg-surface z-10">
              <div className="flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${selectedEvent.type === 'Meeting' ? 'bg-[#14B8A6]' : selectedEvent.type === 'Task Deadline' ? 'bg-[#6366F1]' : 'bg-[#10B981]'}`} />
                <h2 className="text-lg font-bold text-white">
                  {selectedEvent.isNonMeeting ? selectedEvent.type : 'Meeting Details'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsViewModalOpen(false);
                  setSelectedEvent(null);
                }}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Event Title */}
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight">{selectedEvent.title}</h3>
                {selectedEvent.date && selectedEvent.time && (
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <CalendarIcon size={14} className="text-primary" />
                      {new Date(selectedEvent.date).toLocaleDateString('en-US', {
                        weekday: 'short',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock size={14} className="text-primary" />
                      {selectedEvent.time}
                    </span>
                    {selectedEvent.reminderMins && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1 text-teal-400">
                          <Bell size={13} />
                          {selectedEvent.reminderMins}m alert
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Description / Agenda */}
              {selectedEvent.description && (
                <div className="p-3.5 bg-background/70 border border-border rounded-xl">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Description / Agenda</p>
                  <p className="text-sm text-gray-200 whitespace-pre-wrap">{selectedEvent.description}</p>
                </div>
              )}

              {/* Attendees (Interns) */}
              {!selectedEvent.isNonMeeting && (
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    Intern Attendees ({selectedEvent.attendees?.length || 0})
                  </p>
                  {selectedEvent.attendees && selectedEvent.attendees.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {selectedEvent.attendees.map((att, idx) => (
                        <span
                          key={att._id || idx}
                          className="px-3 py-1 bg-primary/10 border border-primary/30 text-primary text-xs font-medium rounded-lg"
                        >
                          {typeof att === 'object' ? att.name || att.email : att}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500 italic">No interns invited.</p>
                  )}
                </div>
              )}

              {/* External Guests */}
              {!selectedEvent.isNonMeeting && selectedEvent.guestDetails && selectedEvent.guestDetails.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Mail size={14} className="text-teal-400" />
                    External Guests ({selectedEvent.guestDetails.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedEvent.guestDetails.map((guest, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 bg-surface border border-border text-gray-200 text-xs rounded-lg inline-flex items-center gap-1.5"
                      >
                        <span className="font-semibold text-white">{guest.name || 'Guest'}</span>
                        {(guest.email || guest.phone) && (
                          <span className="text-[11px] text-gray-400">
                            ({[guest.email, guest.phone].filter(Boolean).join(' • ')})
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Created By */}
              {selectedEvent.createdBy && (
                <div className="text-xs text-gray-500 pt-2 border-t border-border">
                  Organized by: <span className="text-gray-300 font-medium">{selectedEvent.createdBy.name || 'Director'}</span>
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="p-4 border-t border-border bg-background/40 flex items-center justify-between gap-3 sticky bottom-0">
              {!selectedEvent.isNonMeeting ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(selectedEvent._id)}
                    disabled={isDeleting}
                    className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-medium text-xs rounded-xl flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    Delete Event
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsViewModalOpen(false);
                        setSelectedEvent(null);
                      }}
                      className="px-4 py-2 text-xs text-gray-400 hover:text-white cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(selectedEvent)}
                      className="px-4 py-2 bg-primary hover:bg-primary/90 text-white font-medium text-xs rounded-xl flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                    >
                      <Edit3 size={14} /> Edit Event
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setIsViewModalOpen(false);
                      setSelectedEvent(null);
                    }}
                    className="px-4 py-2 text-xs bg-surface border border-border text-white rounded-lg hover:bg-surface/80 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Create / Edit Event Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-surface border border-border w-full max-w-lg rounded-2xl shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-5 border-b border-border sticky top-0 bg-surface z-10">
              <h2 className="text-lg font-bold text-white">
                {editingEventId ? 'Edit Event' : 'Create New Event'}
              </h2>
              <button type="button" onClick={resetForm} className="text-gray-400 hover:text-white cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-white focus:outline-none focus:border-primary"
                  placeholder="Client Meeting"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-white focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Time</label>
                  <input
                    type="time"
                    required
                    value={formData.time}
                    onChange={e => setFormData({ ...formData, time: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Description (Optional)</label>
                <textarea
                  rows="2"
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-white focus:outline-none focus:border-primary"
                  placeholder="Agenda..."
                />
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Reminder Alarm</label>
                <select
                  value={formData.reminderMins}
                  onChange={e => setFormData({ ...formData, reminderMins: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-white focus:outline-none focus:border-primary"
                >
                  <option value={10}>10 Minutes Before (Email + WhatsApp)</option>
                  <option value={20}>20 Minutes Before (Email + WhatsApp)</option>
                  <option value={60}>1 Hour Before (Email + WhatsApp)</option>
                </select>
              </div>

              {/* Multi-select for Interns */}
              <div>
                <label className="block text-xs text-gray-400 mb-2">Invite Attendees (Interns)</label>
                <div className="flex flex-wrap gap-2">
                  {interns.map(intern => (
                    <button
                      key={intern._id}
                      type="button"
                      onClick={() => handleAttendeeToggle(intern._id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        formData.attendees.includes(intern._id)
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-background border-border text-gray-400 hover:text-white'
                      }`}
                    >
                      {intern.name}
                    </button>
                  ))}
                  {interns.length === 0 && (
                    <span className="text-xs text-gray-500 italic">No interns available</span>
                  )}
                </div>
              </div>

              {/* Add External Guest (Optional) */}
              <div className="pt-3 border-t border-border">
                <label className="block text-xs font-medium text-gray-300 mb-2">
                  Add External Guest (Optional)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={guestInput.name}
                    onChange={(e) => setGuestInput({ ...guestInput, name: e.target.value })}
                    placeholder="Guest Name"
                    className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                  />
                  <input
                    type="email"
                    value={guestInput.email}
                    onChange={(e) => setGuestInput({ ...guestInput, email: e.target.value })}
                    placeholder="Guest Email"
                    className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                  />
                  <input
                    type="tel"
                    value={guestInput.phone}
                    onChange={(e) => setGuestInput({ ...guestInput, phone: e.target.value })}
                    placeholder="Guest Phone"
                    className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddGuest}
                    disabled={!guestInput.name.trim() && !guestInput.email.trim() && !guestInput.phone.trim()}
                    className="px-3 py-1.5 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Plus size={14} /> + Add
                  </button>
                </div>

                {/* Display added guests as small pills with an 'X' to remove them */}
                {tempGuests.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 p-2.5 bg-background/60 rounded-xl border border-border/80">
                    {tempGuests.map((guest, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-surface border border-border text-gray-200 shadow-sm"
                      >
                        <span className="font-semibold text-white">{guest.name || 'Guest'}</span>
                        {(guest.email || guest.phone) && (
                          <span className="text-[11px] text-gray-400">
                            ({[guest.email, guest.phone].filter(Boolean).join(' • ')})
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveGuest(idx)}
                          className="text-gray-400 hover:text-red-400 transition-colors ml-0.5 cursor-pointer"
                          title="Remove guest"
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-border flex justify-end gap-3 sticky bottom-0 bg-surface py-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 text-sm text-gray-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-primary text-white font-medium text-sm rounded-lg flex items-center gap-2 cursor-pointer shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="animate-spin" size={16} />
                  ) : editingEventId ? (
                    'Update Event'
                  ) : (
                    'Schedule Event'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Calendar;
