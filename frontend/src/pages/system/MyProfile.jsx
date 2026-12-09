import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import {
  User,
  Shield,
  Key,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Phone,
  ExternalLink,
  Eye,
  EyeOff,
} from 'lucide-react';

const GitHubIcon = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

const LinkedInIcon = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const MyProfile = () => {
  const { user, updateUser } = useAuth();

  // Profile State
  const [name, setName] = useState(user?.name || '');
  const [whatsappNumber, setWhatsappNumber] = useState(user?.whatsappNumber || '');
  const [githubUrl, setGithubUrl] = useState(user?.githubUrl || '');
  const [linkedinId, setLinkedinId] = useState(user?.linkedinId || '');

  // Password State (Self-service only)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  // UI State
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setWhatsappNumber(user.whatsappNumber || '');
      setGithubUrl(user.githubUrl || '');
      setLinkedinId(user.linkedinId || '');
    }
  }, [user]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await api.put('/auth/profile', {
        name,
        whatsappNumber,
        githubUrl,
        linkedinId,
      });

      const updated = res.data?.data;
      if (updated && updateUser) {
        updateUser({
          name: updated.name,
          whatsappNumber: updated.whatsappNumber || '',
          githubUrl: updated.githubUrl || '',
          linkedinId: updated.linkedinId || '',
        });
      }

      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update profile',
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (confirmPassword && newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }

    setIsChangingPassword(true);
    try {
      await api.put('/auth/change-password', { currentPassword, newPassword });
      setMessage({ type: 'success', text: 'Password changed successfully!' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to change password',
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const formattedGithubHref = githubUrl
    ? githubUrl.startsWith('http')
      ? githubUrl
      : `https://github.com/${githubUrl.replace(/^@/, '')}`
    : '';

  const formattedLinkedinHref = linkedinId
    ? linkedinId.startsWith('http')
      ? linkedinId
      : `https://www.linkedin.com/in/${linkedinId.replace(/^@/, '')}`
    : '';

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 pb-12 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">My Profile</h1>
        <p className="text-sm sm:text-base text-gray-400 mt-1">
          Manage your personal details, developer links, and account password.
        </p>
      </div>

      {message.text && (
        <div
          className={`p-4 rounded-xl flex items-center gap-2.5 text-sm ${
            message.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-red-500/10 text-red-400 border border-red-500/20'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 size={18} className="shrink-0" />
          ) : (
            <AlertCircle size={18} className="shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* PROFILE DETAILS */}
        <div className="bg-surface border border-border p-5 sm:p-6 rounded-2xl shadow-lg">
          <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <User className="text-primary" size={20} /> Profile Details
          </h2>

          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold text-2xl shrink-0">
              {name ? name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-white font-medium truncate">{user?.email}</p>
              <span className="px-2.5 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-lg text-xs font-semibold mt-1 inline-block">
                {user?.role
                  ? user.role.charAt(0).toUpperCase() + user.role.slice(1).toLowerCase()
                  : 'User'}
              </span>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3 text-gray-500 pointer-events-none" size={18} />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">
                WhatsApp Number (For Alerts)
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 text-gray-500 pointer-events-none" size={18} />
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                />
              </div>
            </div>

            {/* GitHub Profile Link */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-gray-400">GitHub Profile Link</label>
                {formattedGithubHref && (
                  <a
                    href={formattedGithubHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-primary hover:underline flex items-center gap-1"
                  >
                    Open <ExternalLink size={11} />
                  </a>
                )}
              </div>
              <div className="relative">
                <GitHubIcon className="absolute left-3 top-3 text-gray-500 pointer-events-none" size={18} />
                <input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                />
              </div>
            </div>

            {/* LinkedIn ID / Profile Link */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-gray-400">LinkedIn ID / Profile URL</label>
                {formattedLinkedinHref && (
                  <a
                    href={formattedLinkedinHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-primary hover:underline flex items-center gap-1"
                  >
                    Open <ExternalLink size={11} />
                  </a>
                )}
              </div>
              <div className="relative">
                <LinkedInIcon className="absolute left-3 top-3 text-gray-500 pointer-events-none" size={18} />
                <input
                  type="text"
                  value={linkedinId}
                  onChange={(e) => setLinkedinId(e.target.value)}
                  placeholder="https://linkedin.com/in/username or ID"
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isUpdatingProfile}
              className="w-full bg-primary hover:bg-primary/90 text-white font-medium py-2.5 rounded-xl flex justify-center items-center gap-2 mt-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isUpdatingProfile ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <>
                  <Save size={18} /> Save Changes
                </>
              )}
            </button>
          </form>
        </div>

        {/* SECURITY / SELF-SERVICE PASSWORD CHANGE */}
        <div className="bg-surface border border-border p-5 sm:p-6 rounded-2xl shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Shield className="text-emerald-400" size={20} /> Security &amp; Password
            </h2>
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="text-xs text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
              {showPasswords ? 'Hide' : 'Show'}
            </button>
          </div>
          <p className="text-xs text-gray-400 mb-6">
            Only you can update your account password using your current password.
          </p>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Current Password</label>
              <div className="relative">
                <Key className="absolute left-3 top-3 text-gray-500 pointer-events-none" size={18} />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">New Password</label>
              <div className="relative">
                <Key className="absolute left-3 top-3 text-gray-500 pointer-events-none" size={18} />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  required
                  minLength="6"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1">Confirm New Password</label>
              <div className="relative">
                <Key className="absolute left-3 top-3 text-gray-500 pointer-events-none" size={18} />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  required
                  minLength="6"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isChangingPassword}
              className="w-full bg-background hover:bg-white/5 border border-border text-white font-medium py-2.5 rounded-xl flex justify-center items-center gap-2 mt-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isChangingPassword ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <>
                  <Key size={18} /> Update Password
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default MyProfile;
