import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  Users, UserPlus, Mail, Search, CheckCircle2, AlertCircle,
  Loader2, RefreshCw, Send, X, Clock, Copy, Check, Key, Trash2,
  LayoutGrid, List, CheckSquare, XCircle, Calendar, Shield,
  Eye, Phone, Briefcase, ArrowRight
} from 'lucide-react';

const GitHubIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

const LinkedInIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const HRDirectory = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const currentUserId = user?._id || user?.id;

  // Tabs: 'directory' | 'attendance' | 'leaves'
  const [activeTab, setActiveTab] = useState('directory');

  // --- TAB 1: DIRECTORY STATE ---
  const [teamMembers, setTeamMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'grid'

  // User Profile Modal State
  const [selectedUser, setSelectedUser] = useState(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetPasswordError, setResetPasswordError] = useState('');

  // Invite Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('intern'); // 'intern' | 'employee' | 'client' | 'director'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successBanner, setSuccessBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [inviteCredentials, setInviteCredentials] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  // --- TAB 2: ATTENDANCE STATE ---
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  // --- TAB 3: LEAVE REQUESTS STATE (Live MongoDB) ---
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loadingLeaves, setLoadingLeaves] = useState(false);

  const fetchLeaves = async () => {
    setLoadingLeaves(true);
    try {
      const response = await api.get('/leaves');
      setLeaveRequests(response.data?.data || []);
    } catch (err) {
      console.error('Failed to load leave requests:', err);
    } finally {
      setLoadingLeaves(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, []);

  useEffect(() => {
    if (activeTab === 'directory') {
      fetchTeamMembers();
    } else if (activeTab === 'attendance') {
      fetchAttendance();
    } else if (activeTab === 'leaves') {
      fetchLeaves();
    }
  }, [activeTab]);

  const fetchTeamMembers = async () => {
    setLoadingMembers(true);
    try {
      // Fetch all users
      const response = await api.get('/users');
      setTeamMembers(response.data?.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMembers(false);
    }
  };

  const fetchAttendance = async () => {
    setLoadingAttendance(true);
    try {
      const response = await api.get('/attendance/all');
      setAttendanceLogs(response.data?.data || []);
    } catch (err) {
      console.error('Failed to load attendance', err);
    } finally {
      setLoadingAttendance(false);
    }
  };

  const handleViewProfile = async (member) => {
    setSelectedUser({
      user: member,
      attendanceSummary: { totalRecords: 0, totalMinutes: 0 },
      tasksAssignedCount: 0,
    });
    setProfileError('');
    setResetPasswordValue('');
    setResetPasswordError('');
    setIsProfileOpen(true);
    setLoadingProfile(true);

    try {
      const response = await api.get(`/users/${member._id}`);
      if (response.data?.data) {
        setSelectedUser(response.data.data);
      }
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to load full profile details.');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleCloseProfile = () => {
    setIsProfileOpen(false);
    setProfileError('');
    setResetPasswordValue('');
    setResetPasswordError('');
  };

  const handleResetPassword = async (userId) => {
    setResettingPassword(true);
    setResetPasswordError('');
    setResetPasswordValue('');

    try {
      const response = await api.put(`/users/${userId}/reset-password`);
      const newPwd = response.data?.newPassword || response.data?.tempPasswordPlain || '';
      if (newPwd) {
        setResetPasswordValue(newPwd);
        setSelectedUser((prev) =>
          prev
            ? {
                ...prev,
                user: { ...prev.user, tempPasswordPlain: newPwd },
              }
            : prev
        );
      }
    } catch (err) {
      setResetPasswordError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleDeleteUser = async (id, userName) => {
    if (currentUserId && String(currentUserId) === String(id)) {
      return;
    }

    if (!window.confirm(`Are you sure you want to permanently delete ${userName}?`)) {
      return;
    }

    try {
      await api.delete(`/users/${id}`);
      setTeamMembers((prev) => prev.filter((member) => member._id !== id));
      if (selectedUser?.user?._id === id) {
        handleCloseProfile();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleCopy = (text, field) => {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  // Invite Submit
  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    setSuccessBanner('');
    setErrorBanner('');
    setInviteCredentials(null);
    setIsSubmitting(true);

    try {
      const response = await api.post('/users/invite', {
        name: name.trim(),
        email: email.trim(),
        role,
      });

      const creds = response.data?.credentials;
      const isEmailFailed = response.data?.emailFailed ||
        (response.data?.message && /email (dispatch )?failed/i.test(response.data.message));

      if (creds?.tempPassword) {
        setInviteCredentials({
          email: creds.email || email,
          tempPassword: creds.tempPassword,
          role,
          emailFailed: isEmailFailed,
        });
      }

      if (!isEmailFailed) {
        setSuccessBanner(`Invitation sent successfully to ${email} as ${role.toUpperCase()}.`);
      }

      setName('');
      setEmail('');
      setRole('intern');
      fetchTeamMembers();
    } catch (err) {
      const errorData = err.response?.data;
      const creds = errorData?.credentials;

      if (creds?.tempPassword) {
        setInviteCredentials({
          email: creds.email || email,
          tempPassword: creds.tempPassword,
          role,
          emailFailed: true,
        });
        setName('');
        setEmail('');
        fetchTeamMembers();
      } else {
        setErrorBanner(errorData?.message || 'Failed to send invitation.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Leave Actions (Approve / Reject -> MongoDB)
  const handleLeaveStatusChange = async (id, newStatus) => {
    try {
      const res = await api.put(`/leaves/${id}/status`, { status: newStatus });
      const updated = res.data?.data;
      setLeaveRequests((prev) =>
        prev.map((req) => (req._id === id ? updated || { ...req, status: newStatus } : req))
      );
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update leave status.');
    }
  };

  const handleDeleteLeave = async (id) => {
    if (!window.confirm('Delete this leave request?')) return;
    try {
      await api.delete(`/leaves/${id}`);
      setLeaveRequests((prev) => prev.filter((req) => req._id !== id));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete leave request.');
    }
  };

  // Role Badge Styling Helper (Director = Gold, Employee = Blue, Intern = Teal, Client = Purple)
  const getRoleBadge = (userRole) => {
    switch (userRole) {
      case 'director':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-400">Director</span>;
      case 'accountant':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">Accountant</span>;
      case 'employee':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 border border-blue-500/30 text-blue-400">Employee</span>;
      case 'client':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/15 border border-purple-500/30 text-purple-400">Client</span>;
      case 'intern':
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-500/15 border border-teal-500/30 text-teal-400">Intern</span>;
    }
  };

  const filteredMembers = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return teamMembers.filter((m) => {
      const matchesSearch = !q || m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q);
      const matchesRole = roleFilter === 'all' || m.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [teamMembers, searchTerm, roleFilter]);

  const formatTime = (iso) =>
    iso ? new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }) : '--:--';

  const getSocialLinks = (member) => ({
    ghHref: member?.githubUrl
      ? member.githubUrl.startsWith('http')
        ? member.githubUrl
        : `https://github.com/${member.githubUrl.replace(/^@/, '')}`
      : '',
    liHref: member?.linkedinId
      ? member.linkedinId.startsWith('http')
        ? member.linkedinId
        : `https://www.linkedin.com/in/${member.linkedinId.replace(/^@/, '')}`
      : '',
  });

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in duration-300">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Users className="text-primary shrink-0" size={28} /> HR &amp; Team Directory
          </h1>
          <p className="text-sm sm:text-base text-gray-400 mt-1">
            Manage team members, roles, onboarding invites, attendance logs, and leave requests.
          </p>
        </div>

        {/* 3 Tabs */}
        <div className="flex border-b border-border overflow-x-auto custom-scrollbar">
          <button
            onClick={() => setActiveTab('directory')}
            className={`px-4 sm:px-6 py-3 font-medium text-sm flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'directory' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Users size={18} /> Directory & Access
          </button>
          <button
            onClick={() => setActiveTab('attendance')}
            className={`px-4 sm:px-6 py-3 font-medium text-sm flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'attendance' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Clock size={18} /> Attendance Logs
          </button>
          <button
            onClick={() => setActiveTab('leaves')}
            className={`px-4 sm:px-6 py-3 font-medium text-sm flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'leaves' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <Calendar size={18} /> Leave Requests
            {leaveRequests.filter((r) => r.status === 'Pending').length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-primary text-white font-bold">
                {leaveRequests.filter((r) => r.status === 'Pending').length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* --- TAB 1: DIRECTORY & ACCESS --- */}
      {/* ======================================================== */}
      {activeTab === 'directory' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Invite Form */}
          <div className="bg-surface border border-border rounded-2xl p-4 sm:p-6 shadow-xl">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <UserPlus size={20} className="text-primary" /> Invite New Team Member
            </h2>

            {successBanner && (
              <div className="p-3 mb-4 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl text-sm flex items-center gap-2">
                <CheckCircle2 size={16} /> {successBanner}
              </div>
            )}
            {errorBanner && (
              <div className="p-3 mb-4 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl text-sm flex items-center gap-2">
                <AlertCircle size={16} /> {errorBanner}
              </div>
            )}

            {/* Generated Invite Credentials Card */}
            {inviteCredentials && (
              <div className="p-4 mb-5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-200 shadow-xl animate-in fade-in slide-in-from-top-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Key className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
                    <div>
                      <h4 className="font-semibold text-white text-sm">
                        {inviteCredentials.emailFailed
                          ? 'Account created! Email dispatch failed, but here are the manual credentials:'
                          : 'Account created! Generated login credentials:'}
                      </h4>
                      <p className="text-xs text-blue-300/80 mt-0.5">
                        Please copy and share these credentials with the {inviteCredentials.role} directly.
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setInviteCredentials(null)} className="text-blue-400 hover:text-white p-1 rounded-lg cursor-pointer">
                    <X size={16} />
                  </button>
                </div>

                <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-blue-500/20">
                  <div className="bg-surface/80 border border-blue-500/30 rounded-lg p-2.5 flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <span className="block text-[10px] font-semibold uppercase text-blue-300">Email</span>
                      <span className="text-xs font-mono text-white truncate block">{inviteCredentials.email}</span>
                    </div>
                    <button onClick={() => handleCopy(inviteCredentials.email, 'email')} className="p-1.5 text-blue-300 hover:text-white cursor-pointer">
                      {copiedField === 'email' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    </button>
                  </div>
                  <div className="bg-surface/80 border border-blue-500/30 rounded-lg p-2.5 flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <span className="block text-[10px] font-semibold uppercase text-blue-300">Temporary Password</span>
                      <span className="text-xs font-mono text-emerald-400 font-bold truncate block">{inviteCredentials.tempPassword}</span>
                    </div>
                    <button onClick={() => handleCopy(inviteCredentials.tempPassword, 'password')} className="p-1.5 text-blue-300 hover:text-white cursor-pointer">
                      {copiedField === 'password' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                  placeholder="John Doe"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                  placeholder="john@jmcreation.com"
                />
              </div>

              {/* Role Dropdown (Intern, Employee, Client, Director) */}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="intern">Intern</option>
                  <option value="employee">Employee</option>
                  <option value="accountant">Accountant</option>
                  <option value="client">Client</option>
                  <option value="director">Director</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-6 bg-primary text-white font-medium text-xs rounded-xl flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />}
                Send Invite
              </button>
            </form>
          </div>

          {/* Directory Toolbar: Search, Role Filter, Grid/List Toggle */}
          <div className="bg-surface border border-border rounded-2xl p-4 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Search */}
            <div className="relative w-full lg:w-80">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
              <input
                type="text"
                placeholder="Search team members by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
              {/* Role Filter */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'intern', 'employee', 'accountant', 'director', 'client'].map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                      roleFilter === r
                        ? 'bg-primary text-white'
                        : 'bg-background hover:bg-white/5 border border-border text-gray-400'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              {/* Grid / List View Toggle */}
              <div className="flex items-center bg-background border border-border rounded-xl p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'list' ? 'bg-primary text-white' : 'text-gray-400 hover:text-white'
                  }`}
                  title="List View"
                >
                  <List size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'grid' ? 'bg-primary text-white' : 'text-gray-400 hover:text-white'
                  }`}
                  title="Grid View"
                >
                  <LayoutGrid size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Directory Content (List View vs Grid View) */}
          {loadingMembers ? (
            <div className="h-64 flex flex-col items-center justify-center text-primary gap-3">
              <Loader2 className="animate-spin" size={32} />
              <p className="text-xs text-gray-400">Loading directory...</p>
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="bg-surface/50 border border-border rounded-2xl p-12 text-center text-gray-400">
              No team members found matching your search.
            </div>
          ) : viewMode === 'list' ? (
            /* --- 1. LIST VIEW (Mobile Cards + Desktop Table) --- */
            <>
              {/* Mobile Stacked Cards (< md) */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {filteredMembers.map((member) => {
                  const { ghHref, liHref } = getSocialLinks(member);
                  const isSelf = currentUserId && String(currentUserId) === String(member._id);

                  return (
                    <div
                      key={member._id}
                      onClick={() => handleViewProfile(member)}
                      className="bg-surface border border-border hover:border-primary/40 rounded-2xl p-4 space-y-3 shadow-lg cursor-pointer transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                            {member.name?.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{member.name}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-primary/15 text-primary border border-primary/20 shrink-0">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-400 truncate">{member.email}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleViewProfile(member)}
                            className="p-2 rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                            title="View Profile"
                          >
                            <Eye size={16} />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(member._id, member.name)}
                              className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                              title="Delete Member"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                        <div className="flex items-center gap-2">
                          {getRoleBadge(member.role)}
                          <span className="text-emerald-400 text-xs flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                            Active
                          </span>
                        </div>

                        {(ghHref || liHref) && (
                          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            {ghHref && (
                              <a
                                href={ghHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg bg-background border border-border text-gray-300 hover:text-white"
                                title="GitHub Profile"
                              >
                                <GitHubIcon size={14} />
                              </a>
                            )}
                            {liHref && (
                              <a
                                href={liHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg bg-background border border-border text-primary hover:text-white"
                                title="LinkedIn Profile"
                              >
                                <LinkedInIcon size={14} />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block bg-surface border border-border rounded-2xl shadow-xl overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[600px]">
                  <thead className="bg-background text-gray-400 text-xs uppercase border-b border-border">
                    <tr>
                      <th className="p-4">Member</th>
                      <th className="p-4">Role</th>
                      <th className="p-4">Links</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredMembers.map((member) => {
                      const { ghHref, liHref } = getSocialLinks(member);
                      const isSelf = currentUserId && String(currentUserId) === String(member._id);

                      return (
                        <tr
                          key={member._id}
                          onClick={() => handleViewProfile(member)}
                          className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                        >
                          <td className="p-4 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-sm shadow-inner shrink-0">
                              {member.name?.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-white truncate flex items-center gap-1.5">
                                <span className="truncate">{member.name}</span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-primary/15 text-primary border border-primary/20 shrink-0">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-gray-500 truncate">{member.email}</div>
                            </div>
                          </td>
                          <td className="p-4">{getRoleBadge(member.role)}</td>
                          <td className="p-4" onClick={(e) => e.stopPropagation()}>
                            {ghHref || liHref ? (
                              <div className="flex items-center gap-2">
                                {ghHref && (
                                  <a
                                    href={ghHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 rounded-lg bg-background border border-border text-gray-300 hover:text-white hover:border-primary/40 transition-colors"
                                    title="GitHub"
                                  >
                                    <GitHubIcon size={14} />
                                  </a>
                                )}
                                {liHref && (
                                  <a
                                    href={liHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 rounded-lg bg-background border border-border text-primary hover:text-white hover:border-primary/40 transition-colors"
                                    title="LinkedIn"
                                  >
                                    <LinkedInIcon size={14} />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-600">—</span>
                            )}
                          </td>
                          <td className="p-4">
                            <span className="text-emerald-400 text-xs flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                              Active
                            </span>
                          </td>
                          <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleViewProfile(member)}
                                className="p-2 rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                                title="View Profile"
                              >
                                <Eye size={16} />
                              </button>
                              {/* Delete Button (available for all roles except logged-in user) */}
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(member._id, member.name)}
                                  className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                  title="Delete Member"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            /* --- 2. GRID VIEW (grid-cols-1 sm:grid-cols-2 lg:grid-cols-3) --- */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMembers.map((member) => {
                const { ghHref, liHref } = getSocialLinks(member);
                const isSelf = currentUserId && String(currentUserId) === String(member._id);

                return (
                  <div
                    key={member._id}
                    onClick={() => handleViewProfile(member)}
                    className="bg-surface border border-border hover:border-primary/50 p-5 rounded-2xl shadow-lg transition-all flex flex-col justify-between group cursor-pointer"
                  >
                    <div>
                      {/* Top Row: Avatar & Actions */}
                      <div className="flex items-start justify-between mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-lg shadow-inner">
                          {member.name?.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          {ghHref && (
                            <a
                              href={ghHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                              title="GitHub"
                            >
                              <GitHubIcon size={15} />
                            </a>
                          )}
                          {liHref && (
                            <a
                              href={liHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 transition-colors"
                              title="LinkedIn"
                            >
                              <LinkedInIcon size={15} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleViewProfile(member)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                            title="View Profile"
                          >
                            <Eye size={15} />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(member._id, member.name)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                              title="Delete Member"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Name & Email */}
                      <h3 className="font-bold text-white text-base group-hover:text-primary transition-colors truncate flex items-center gap-2">
                        <span className="truncate">{member.name}</span>
                        {isSelf && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-primary/15 text-primary border border-primary/20 shrink-0">
                            You
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{member.email}</p>
                    </div>

                    {/* Bottom Row: Role Badge & Active Status */}
                    <div className="mt-5 pt-3 border-t border-border/80 flex items-center justify-between text-xs">
                      {getRoleBadge(member.role)}
                      <span className="text-emerald-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" /> Active
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* --- TAB 2: ATTENDANCE LOGS --- */}
      {/* ======================================================== */}
      {activeTab === 'attendance' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-surface border border-border rounded-2xl shadow-xl overflow-hidden">
            <div className="p-4 border-b border-border flex justify-between items-center bg-background/50">
              <h2 className="font-bold text-white flex items-center gap-2">
                <Clock size={18} className="text-primary" /> Company Attendance
              </h2>
              <button onClick={fetchAttendance} className="text-gray-400 hover:text-white cursor-pointer">
                <RefreshCw size={16} className={loadingAttendance ? 'animate-spin' : ''} />
              </button>
            </div>

            {/* Mobile Attendance Cards (< md) */}
            <div className="md:hidden divide-y divide-border">
              {loadingAttendance ? (
                <div className="p-8 text-center text-primary">
                  <Loader2 size={24} className="animate-spin mx-auto" />
                </div>
              ) : attendanceLogs.length === 0 ? (
                <div className="p-8 text-center text-gray-500 text-sm">No records found.</div>
              ) : (
                attendanceLogs.map((log) => (
                  <div key={log._id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {log.user?.name || 'Unknown'}
                        </p>
                        <p className="text-xs text-gray-500 truncate">{log.user?.email}</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">{log.date}</p>
                      </div>
                      <span className="px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-lg font-bold font-mono text-xs shrink-0">
                        {Math.floor((log.totalMinutes || 0) / 60)}h {(log.totalMinutes || 0) % 60}m
                      </span>
                    </div>
                    {log.sessions?.length > 0 && (
                      <div className="space-y-1 pt-2 border-t border-border/60">
                        {log.sessions.map((session, idx) => (
                          <div key={idx} className="text-xs text-gray-400 flex items-center gap-2">
                            <Clock size={12} className="text-gray-500 shrink-0" />
                            <span>S{idx + 1}:</span>
                            <span className="font-mono text-gray-300">
                              {formatTime(session.punchIn)} -{' '}
                              {session.punchOut ? (
                                formatTime(session.punchOut)
                              ) : (
                                <span className="text-emerald-400 font-bold">Active</span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-gray-400 text-xs uppercase border-b border-border">
                  <tr>
                    <th className="p-4">Date</th>
                    <th className="p-4">Employee</th>
                    <th className="p-4">Total Hours</th>
                    <th className="p-4">Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loadingAttendance ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-primary">
                        <Loader2 size={24} className="animate-spin mx-auto" />
                      </td>
                    </tr>
                  ) : attendanceLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-gray-500">
                        No records found.
                      </td>
                    </tr>
                  ) : (
                    attendanceLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-white/[0.02] align-top transition-colors">
                        <td className="p-4 text-white font-medium">{log.date}</td>
                        <td className="p-4">
                          <div className="text-white font-medium">{log.user?.name || 'Unknown'}</div>
                          <div className="text-xs text-gray-500">{log.user?.email}</div>
                        </td>
                        <td className="p-4">
                          <span className="px-3 py-1 bg-primary/10 text-primary border border-primary/20 rounded-lg font-bold font-mono text-xs">
                            {Math.floor((log.totalMinutes || 0) / 60)}h {(log.totalMinutes || 0) % 60}m
                          </span>
                        </td>
                        <td className="p-4 space-y-1">
                          {log.sessions?.map((session, idx) => (
                            <div key={idx} className="text-xs text-gray-400 flex items-center gap-2">
                              <Clock size={12} className="text-gray-500" />
                              <span>Session {idx + 1}:</span>
                              <span className="font-mono text-gray-300">
                                {formatTime(session.punchIn)} -{' '}
                                {session.punchOut ? (
                                  formatTime(session.punchOut)
                                ) : (
                                  <span className="text-emerald-400 font-bold">Active</span>
                                )}
                              </span>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* --- TAB 3: LEAVE REQUESTS (SHELL) --- */}
      {/* ======================================================== */}
      {activeTab === 'leaves' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-surface border border-border rounded-2xl shadow-xl overflow-hidden">
            <div className="p-4 border-b border-border flex justify-between items-center bg-background/50">
              <div>
                <h2 className="font-bold text-white flex items-center gap-2">
                  <Calendar size={18} className="text-primary" /> Employee Leave Requests
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">Review, approve, or reject employee leave applications.</p>
              </div>
            </div>

            {/* Mobile Leave Request Cards (< md) */}
            <div className="md:hidden divide-y divide-border">
              {loadingLeaves ? (
                <div className="p-8 text-center text-primary">
                  <Loader2 size={24} className="animate-spin mx-auto" />
                </div>
              ) : leaveRequests.length === 0 ? (
                <div className="p-8 text-center text-gray-500 text-sm">
                  No leave requests submitted in the database yet.
                </div>
              ) : (
                leaveRequests.map((req) => {
                  const fromStr = req.fromDate
                    ? new Date(req.fromDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                    : '';
                  const toStr = req.toDate
                    ? new Date(req.toDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                    : '';
                  return (
                    <div key={req._id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {req.user?.name || 'Team Member'}
                          </p>
                          <p className="text-xs text-gray-500 truncate">{req.user?.email || ''}</p>
                          <p className="text-xs text-primary font-medium mt-1">
                            {fromStr === toStr ? fromStr : `${fromStr} - ${toStr}`}
                          </p>
                        </div>
                        {req.status === 'Approved' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
                            Approved
                          </span>
                        ) : req.status === 'Rejected' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/15 border border-red-500/30 text-red-400 shrink-0">
                            Rejected
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0">
                            Pending
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-300 leading-relaxed">{req.reason}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                        <button
                          onClick={() => handleLeaveStatusChange(req._id, 'Approved')}
                          disabled={req.status === 'Approved'}
                          className="flex-1 px-3 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <CheckSquare size={13} /> Approve
                        </button>
                        <button
                          onClick={() => handleLeaveStatusChange(req._id, 'Rejected')}
                          disabled={req.status === 'Rejected'}
                          className="flex-1 px-3 py-2 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-400 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <XCircle size={13} /> Reject
                        </button>
                        <button
                          onClick={() => handleDeleteLeave(req._id)}
                          className="p-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 rounded-lg cursor-pointer"
                          title="Delete leave request"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-gray-400 text-xs uppercase border-b border-border">
                  <tr>
                    <th className="p-4">Employee</th>
                    <th className="p-4">Date</th>
                    <th className="p-4">Reason</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loadingLeaves ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-primary">
                        <Loader2 size={24} className="animate-spin mx-auto" />
                      </td>
                    </tr>
                  ) : leaveRequests.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-500">
                        No leave requests submitted in the database yet.
                      </td>
                    </tr>
                  ) : (
                    leaveRequests.map((req) => {
                      const fromStr = req.fromDate
                        ? new Date(req.fromDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                        : '';
                      const toStr = req.toDate
                        ? new Date(req.toDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                        : '';

                      return (
                        <tr key={req._id} className="hover:bg-white/[0.02] transition-colors">
                          {/* Employee */}
                          <td className="p-4">
                            <div className="font-medium text-white">{req.user?.name || 'Team Member'}</div>
                            <div className="text-xs text-gray-500">{req.user?.email || ''}</div>
                            <span className="text-[10px] text-gray-400 uppercase font-semibold mt-0.5 inline-block">
                              {req.user?.role || 'Staff'}
                            </span>
                          </td>

                          {/* Date */}
                          <td className="p-4 text-xs text-gray-300 font-medium whitespace-nowrap">
                            {fromStr === toStr ? fromStr : `${fromStr} - ${toStr}`}
                          </td>

                          {/* Reason */}
                          <td className="p-4 text-xs text-gray-300 max-w-xs">
                            {req.reason}
                          </td>

                          {/* Status */}
                          <td className="p-4 whitespace-nowrap">
                            {req.status === 'Approved' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 inline-flex items-center gap-1">
                                <CheckCircle2 size={12} /> Approved
                              </span>
                            ) : req.status === 'Rejected' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/15 border border-red-500/30 text-red-400 inline-flex items-center gap-1">
                                <XCircle size={12} /> Rejected
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-400 inline-flex items-center gap-1">
                                <Clock size={12} /> Pending Review
                              </span>
                            )}
                          </td>

                          {/* Actions: Approve / Reject / Delete Buttons */}
                          <td className="p-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleLeaveStatusChange(req._id, 'Approved')}
                                disabled={req.status === 'Approved'}
                                className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                                title="Approve leave"
                              >
                                <CheckSquare size={13} /> Approve
                              </button>
                              <button
                                onClick={() => handleLeaveStatusChange(req._id, 'Rejected')}
                                disabled={req.status === 'Rejected'}
                                className="px-3 py-1.5 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-400 text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                                title="Reject leave"
                              >
                                <XCircle size={13} /> Reject
                              </button>
                              <button
                                onClick={() => handleDeleteLeave(req._id)}
                                className="p-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 rounded-lg transition-colors cursor-pointer"
                                title="Delete leave request"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* --- USER PROFILE MODAL / DRAWER --- */}
      {/* ======================================================== */}
      {isProfileOpen && selectedUser?.user && (() => {
        const profileUser = selectedUser.user;
        const attendanceSummary = selectedUser.attendanceSummary || { totalRecords: 0, totalMinutes: 0 };
        const tasksAssignedCount = selectedUser.tasksAssignedCount ?? 0;
        const isCurrentProfile = currentUserId && String(currentUserId) === String(profileUser._id);
        const { ghHref, liHref } = getSocialLinks(profileUser);
        const joinedDate = profileUser.createdAt
          ? new Date(profileUser.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
          : 'Unknown';
        const phoneNumber = profileUser.whatsappNumber || profileUser.phone || 'Not provided';
        const totalHrs = Math.floor((attendanceSummary.totalMinutes || 0) / 60);
        const totalMins = (attendanceSummary.totalMinutes || 0) % 60;

        return (
          <div
            onClick={handleCloseProfile}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-5 sm:p-6 pb-safe space-y-6"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center font-extrabold text-2xl shadow-inner shrink-0">
                    {profileUser.name?.charAt(0).toUpperCase() || '?'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg sm:text-xl font-bold text-white truncate">
                        {profileUser.name}
                      </h3>
                      {getRoleBadge(profileUser.role)}
                    </div>
                    <p className="text-xs sm:text-sm text-gray-400 truncate mt-1 flex items-center gap-1.5">
                      <Mail size={13} className="text-gray-500 shrink-0" />
                      <span className="truncate">{profileUser.email}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCloseProfile}
                  className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {profileError && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400 flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              {/* Contact & Joined Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-background/80 border border-border rounded-xl p-3.5">
                  <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold flex items-center gap-1.5">
                    <Phone size={12} className="text-primary" /> Phone / WhatsApp
                  </span>
                  <p className="text-sm font-medium text-white mt-1 truncate">{phoneNumber}</p>
                </div>

                <div className="bg-background/80 border border-border rounded-xl p-3.5">
                  <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold flex items-center gap-1.5">
                    <Calendar size={12} className="text-primary" /> Joined Date
                  </span>
                  <p className="text-sm font-medium text-white mt-1">{joinedDate}</p>
                </div>
              </div>

              {/* Quick Stats */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Activity Summary
                  </h4>
                  {loadingProfile && (
                    <span className="text-xs text-primary flex items-center gap-1.5">
                      <Loader2 size={12} className="animate-spin" /> Syncing stats...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-background border border-border rounded-xl p-4">
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <Clock size={14} className="text-primary shrink-0" />
                      <span>Attendance Records</span>
                    </div>
                    <div className="text-2xl font-extrabold text-white mt-1.5">
                      {loadingProfile ? '—' : attendanceSummary.totalRecords}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {loadingProfile ? 'Loading...' : `${totalHrs}h ${totalMins}m worked`}
                    </p>
                  </div>

                  <div className="bg-background border border-border rounded-xl p-4">
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <Briefcase size={14} className="text-primary shrink-0" />
                      <span>Tasks Assigned</span>
                    </div>
                    <div className="text-2xl font-extrabold text-white mt-1.5">
                      {loadingProfile ? '—' : tasksAssignedCount}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5">Total assigned tasks</p>
                  </div>
                </div>
              </div>

              {/* Account Credentials Section */}
              <div className="bg-background border border-border rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                    <Key size={13} className="text-primary" /> Account Credentials
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleResetPassword(profileUser._id)}
                    disabled={resettingPassword || loadingProfile}
                    className="px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {resettingPassword ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Key size={13} />
                    )}
                    Reset Password
                  </button>
                </div>

                {resetPasswordError && (
                  <div className="p-2.5 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-400 flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{resetPasswordError}</span>
                  </div>
                )}

                {loadingProfile ? (
                  <p className="text-xs text-gray-500">Checking credential status...</p>
                ) : profileUser.tempPasswordPlain ? (
                  <div className="space-y-1.5">
                    <p className="text-xs text-amber-300/90 font-medium">
                      Temporary Password (Not changed yet):
                    </p>
                    <div className="flex items-center justify-between gap-2 bg-surface border border-border rounded-lg px-3 py-2">
                      <code className="text-xs font-mono text-emerald-400 font-bold break-all">
                        {profileUser.tempPasswordPlain}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(profileUser.tempPasswordPlain, 'modal-temp-password')}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                        title="Copy temporary password"
                      >
                        {copiedField === 'modal-temp-password' ? (
                          <Check size={14} className="text-emerald-400" />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Password has been securely set by the user. Use Reset Password if they forgot it.
                  </p>
                )}

                {resetPasswordValue && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5 animate-in fade-in">
                    <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 size={14} /> Password Reset Complete — Share New Temporary Password:
                    </p>
                    <div className="flex items-center justify-between gap-2 bg-surface/90 border border-emerald-500/30 rounded-lg px-3 py-2">
                      <code className="text-xs font-mono text-emerald-400 font-bold break-all">
                        {resetPasswordValue}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(resetPasswordValue, 'modal-reset-password')}
                        className="p-1.5 rounded-lg text-emerald-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                        title="Copy new password"
                      >
                        {copiedField === 'modal-reset-password' ? (
                          <Check size={14} className="text-emerald-400" />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Social Links (if present) */}
              {(ghHref || liHref) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ghHref && (
                    <a
                      href={ghHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-background border border-border text-xs text-gray-300 hover:text-white hover:border-primary/40 inline-flex items-center gap-2 transition-colors"
                    >
                      <GitHubIcon size={14} /> GitHub
                    </a>
                  )}
                  {liHref && (
                    <a
                      href={liHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-background border border-border text-xs text-primary hover:text-white hover:border-primary/40 inline-flex items-center gap-2 transition-colors"
                    >
                      <LinkedInIcon size={14} /> LinkedIn
                    </a>
                  )}
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
                {isCurrentProfile ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseProfile();
                      navigate('/profile');
                    }}
                    className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    View Full Profile <ArrowRight size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDeleteUser(profileUser._id, profileUser.name)}
                    className="px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} /> Delete User
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCloseProfile}
                  className="px-4 py-2 rounded-xl bg-background hover:bg-white/5 border border-border text-gray-300 text-xs font-semibold transition-colors cursor-pointer ml-auto"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
};

export default HRDirectory;
