import { useState, useEffect } from 'react';
import api from '../../api/axios';
import {
  X,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  CreditCard,
  Plus,
  Loader2,
  AlertCircle,
  Save,
  Layers,
  Users,
  Check,
  CheckCircle2,
  IndianRupee,
} from 'lucide-react';

const PROJECT_TYPE_OPTIONS = [
  'Web Development',
  'Event Management',
  'Photography',
  'Videography',
  'Video Editing',
  'Photoshop / Graphic Design',
  'Stage & Lighting',
  'Other',
];

const AddClientModal = ({
  isOpen,
  onClose,
  onClientCreated,
  onClientUpdated,
  editingClient = null,
  interns = [],
}) => {
  const isEditMode = Boolean(editingClient?._id);
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gstId, setGstId] = useState('');
  const [address, setAddress] = useState('');
  const [division, setDivision] = useState('JM Creations');
  const [category, setCategory] = useState('Other');
  const [priority, setPriority] = useState('Medium');

  // Auto-Linked Agency Project State (Add mode)
  const [projectType, setProjectType] = useState('Event Management');
  const [assignedTeam, setAssignedTeam] = useState([]);
  const [projectBudget, setProjectBudget] = useState('');
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Optional initial service
  const [includeService, setIncludeService] = useState(false);
  const [serviceName, setServiceName] = useState('');
  const [personInCharge, setPersonInCharge] = useState('');
  const [agreedPrice, setAgreedPrice] = useState('');
  const [paidAmount, setPaidAmount] = useState('0');
  const [deadline, setDeadline] = useState('');
  const [serviceStatus, setServiceStatus] = useState('Active');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch team members from /api/users when Add Client modal opens
  useEffect(() => {
    if (!isOpen || isEditMode) return;
    let active = true;
    const loadUsers = async () => {
      setLoadingUsers(true);
      try {
        const res = await api.get('/users');
        if (!active) return;
        const usersList = res.data?.data || [];
        setAvailableUsers(
          usersList.filter((u) => ['intern', 'employee', 'director'].includes(u.role))
        );
      } catch {
        if (active) setAvailableUsers(interns || []);
      } finally {
        if (active) setLoadingUsers(false);
      }
    };
    loadUsers();
    return () => {
      active = false;
    };
  }, [isOpen, isEditMode, interns]);

  // Reset or populate form when modal opens or closes
  useEffect(() => {
    if (isOpen && editingClient) {
      setCompanyName(editingClient.companyName || '');
      setContactPerson(editingClient.contactPerson || '');
      setEmail(editingClient.email || '');
      setPhone(editingClient.phone || '');
      setGstId(editingClient.gstId && editingClient.gstId !== 'N/A' ? editingClient.gstId : '');
      setAddress(editingClient.address || '');
      setDivision(editingClient.division || 'JM Creations');
      setCategory(editingClient.category || 'Other');
      setPriority(editingClient.priority || 'Medium');
      setIncludeService(false);
      setError('');
      setSuccessMsg('');
      setIsSubmitting(false);
    } else if (!isOpen || !editingClient) {
      setCompanyName('');
      setContactPerson('');
      setEmail('');
      setPhone('');
      setGstId('');
      setAddress('');
      setDivision('JM Creations');
      setCategory('Other');
      setPriority('Medium');
      setProjectType('Event Management');
      setAssignedTeam([]);
      setProjectBudget('');
      setIncludeService(false);
      setServiceName('');
      setPersonInCharge('');
      setAgreedPrice('');
      setPaidAmount('0');
      setDeadline('');
      setServiceStatus('Active');
      setError('');
      setSuccessMsg('');
      setIsSubmitting(false);
    }
  }, [isOpen, editingClient]);

  const toggleTeamMember = (userId) => {
    setAssignedTeam((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!companyName.trim()) {
      setError('Company Name is required.');
      return;
    }
    if (!contactPerson.trim()) {
      setError('Contact Person is required.');
      return;
    }
    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }
    if (!phone.trim()) {
      setError('Phone number is required.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        companyName: companyName.trim(),
        contactPerson: contactPerson.trim(),
        email: email.trim(),
        phone: phone.trim(),
        gstId: gstId.trim() || 'N/A',
        address: address.trim(),
        division,
        category,
        priority,
      };

      if (isEditMode) {
        const response = await api.put(`/clients/${editingClient._id}`, payload);
        const updatedClient = response.data?.data || response.data;
        if (onClientUpdated) {
          onClientUpdated(updatedClient);
        }
        onClose();
        return;
      }

      if (includeService && serviceName.trim()) {
        const numericAgreed = parseFloat(agreedPrice) || 0;
        const numericPaid = parseFloat(paidAmount) || 0;

        const newService = {
          serviceName: serviceName.trim(),
          agreedPrice: numericAgreed,
          paidAmount: numericPaid,
          status: serviceStatus || 'Active',
        };

        if (personInCharge && /^[0-9a-fA-F]{24}$/.test(personInCharge)) {
          newService.personInCharge = personInCharge;
        }
        if (deadline) {
          newService.deadline = deadline;
        }

        payload.services = [newService];
      }

      // Include auto-project assignment metadata in POST /api/clients
      payload.projectType = projectType;
      payload.assignedTeam = assignedTeam;
      if (projectBudget !== '') {
        payload.budget = parseFloat(projectBudget) || 0;
      }

      const response = await api.post('/clients', payload);
      const createdClient = response.data?.data || response.data;
      const createdProject = response.data?.project || null;
      const confirmationText = 'Client created and project assigned automatically!';

      setSuccessMsg(confirmationText);

      if (onClientCreated) {
        onClientCreated(createdClient, createdProject, confirmationText);
      }
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to create client. Please verify the details.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm transition-opacity duration-200"
      aria-modal="true"
      role="dialog"
      aria-labelledby="add-client-title"
    >
      <div
        className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-surface">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="add-client-title" className="text-xl font-bold text-white tracking-tight">
                {isEditMode ? 'Edit Client' : 'Add New Client'}
              </h2>
              <p className="text-xs text-gray-400">
                {isEditMode
                  ? 'Update client division, category, priority, and billing details'
                  : 'Register a new client company into the JM CRM system'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors duration-200"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Client Details Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
              Company & Contact Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Company Name */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Company Name <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Acme Corporation"
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                </div>
              </div>

              {/* Contact Person */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Contact Person <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="e.g. John Doe"
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Email Address <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. billing@acme.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Phone Number <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 9876543210"
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                </div>
              </div>

              {/* GSTIN */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  GST Identification Number (GSTIN)
                </label>
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={gstId}
                    onChange={(e) => setGstId(e.target.value.toUpperCase())}
                    placeholder="e.g. 33AAAAA0000A1Z5"
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-white placeholder-gray-500 text-sm uppercase focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                </div>
              </div>

              {/* Division */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Agency Division
                </label>
                <select
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-white text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                >
                  <option value="JM Creations">JM Creations</option>
                  <option value="Jina Groups">Jina Groups</option>
                </select>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Client Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-white text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                >
                  <option value="Event">Event</option>
                  <option value="Hospital">Hospital</option>
                  <option value="Birthday">Birthday</option>
                  <option value="Corporate">Corporate</option>
                  <option value="Web Development">Web Development</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Priority */}
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Priority Level
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-white text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              {/* Address */}
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Office / Billing Address
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Enter complete office address, street, city, state, pin code"
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Auto-Create Linked Agency Project Section (Add mode only) */}
          {!isEditMode && (
            <div className="pt-4 border-t border-border/60 space-y-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
                  <Layers size={14} /> Auto-Assigned Agency Project
                </span>
                <p className="text-xs text-gray-400 mt-0.5">
                  A tracked project and 3 starter tasks will be created automatically when you add this client.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-background border border-border space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Project Type Dropdown */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Project Type
                    </label>
                    <select
                      value={projectType}
                      onChange={(e) => setProjectType(e.target.value)}
                      className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-white text-sm focus:border-primary"
                    >
                      {PROJECT_TYPE_OPTIONS.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Project Budget (Optional) */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Project Budget (₹) <span className="text-gray-500">(Optional)</span>
                    </label>
                    <div className="relative">
                      <IndianRupee className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="number"
                        min="0"
                        value={projectBudget}
                        onChange={(e) => setProjectBudget(e.target.value)}
                        placeholder="e.g. 75000"
                        className="w-full pl-9 pr-4 py-2.5 bg-surface border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* Assign Team Multi-Select */}
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-2 flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    Assign Team ({assignedTeam.length} selected)
                  </label>

                  {loadingUsers ? (
                    <div className="flex items-center gap-2 text-xs text-gray-400 py-2">
                      <Loader2 size={14} className="animate-spin text-primary" /> Loading team members...
                    </div>
                  ) : (availableUsers.length > 0 ? availableUsers : interns).length === 0 ? (
                    <p className="text-xs text-gray-500">No team members found.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                      {(availableUsers.length > 0 ? availableUsers : interns).map((member) => {
                        const memberId = member._id || member.id;
                        const isSelected = assignedTeam.includes(memberId);
                        return (
                          <button
                            key={memberId}
                            type="button"
                            onClick={() => toggleTeamMember(memberId)}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${isSelected
                                ? 'bg-primary/15 border-primary text-white'
                                : 'bg-surface border-border text-gray-300 hover:border-primary/40'
                              }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{member.name}</p>
                              <p className="text-[10px] text-gray-400 capitalize truncate">
                                {member.role}
                              </p>
                            </div>
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${isSelected
                                  ? 'bg-primary border-primary text-white'
                                  : 'border-gray-600'
                                }`}
                            >
                              {isSelected && <Check size={11} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Optional Initial Service Section (Add mode only) */}
          {!isEditMode && (
            <div className="pt-2 border-t border-border/60">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Initial Project / Service
                  </span>
                  <p className="text-xs text-gray-400">
                    Attach an initial project or service to this client now (optional)
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeService}
                    onChange={(e) => setIncludeService(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              {includeService && (
                <div className="p-4 rounded-xl bg-background border border-border space-y-4 animate-in fade-in duration-200">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Service Name */}
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Service / Project Name <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={serviceName}
                        onChange={(e) => setServiceName(e.target.value)}
                        placeholder="e.g. Website Development, CRM Mobile App"
                        className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary"
                      />
                    </div>

                    {/* Person In Charge (Intern) */}
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Person In Charge (Intern)
                      </label>
                      <select
                        value={personInCharge}
                        onChange={(e) => setPersonInCharge(e.target.value)}
                        className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-white text-sm focus:border-primary"
                      >
                        <option value="">-- Select Person In Charge --</option>
                        {interns.map((intern) => (
                          <option key={intern._id || intern.id} value={intern._id || intern.id}>
                            {intern.name} {intern.email ? `(${intern.email})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Service Status */}
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Service Status
                      </label>
                      <select
                        value={serviceStatus}
                        onChange={(e) => setServiceStatus(e.target.value)}
                        className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-white text-sm focus:border-primary"
                      >
                        <option value="Active">Active</option>
                        <option value="Completed">Completed</option>
                        <option value="On Hold">On Hold</option>
                      </select>
                    </div>

                    {/* Agreed Price */}
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Agreed Price (₹) <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={agreedPrice}
                        onChange={(e) => setAgreedPrice(e.target.value)}
                        placeholder="e.g. 50000"
                        className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary"
                      />
                    </div>

                    {/* Paid Amount */}
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Initial Paid Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(e.target.value)}
                        placeholder="e.g. 20000"
                        className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-white placeholder-gray-500 text-sm focus:border-primary"
                      />
                    </div>

                    {/* Deadline */}
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Project Deadline
                      </label>
                      <input
                        type="date"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                        className="w-full px-4 py-2.5 bg-surface border border-border rounded-xl text-white text-sm focus:border-primary"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl border border-border text-gray-300 hover:text-white hover:bg-white/5 text-sm font-medium transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-medium text-sm flex items-center gap-2 shadow-lg shadow-primary/20 transition-all duration-200 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isEditMode ? 'Saving Changes...' : 'Saving Client...'}</span>
                </>
              ) : (
                <>
                  {isEditMode ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{isEditMode ? 'Save Changes' : 'Add Client'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddClientModal;

