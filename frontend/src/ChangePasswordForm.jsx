import { useState } from 'react';
import ApiService from './apiService';

export default function ChangePasswordForm({
  theme = 'dark',
  accentColor = '#14b8a6',
  onSuccess,
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isLight = theme === 'light';
  const labelColor = isLight ? '#2F4156' : '#9ca3af';
  const inputBg = isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.04)';
  const inputBorder = isLight ? '#C8D9E6' : '#1f2937';
  const inputText = isLight ? '#2F4156' : '#f9fafb';
  const headingColor = isLight ? '#2F4156' : '#ffffff';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Please fill in all three password fields.');
      return;
    }
    if (newPassword.length < 4) {
      setError('New password must be at least 4 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('New password must be different from your current password.');
      return;
    }

    setLoading(true);
    try {
      await ApiService.changePassword(currentPassword, newPassword, confirmPassword);
      setSuccess('Password changed successfully! Use your new password next time you log in.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message || 'Could not change password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: `1.5px solid ${inputBorder}`,
    backgroundColor: inputBg,
    color: inputText,
    fontSize: '16px',
    outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '11.5px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.4px',
    color: labelColor,
    marginBottom: '6px',
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: headingColor, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Change Password
        </h4>
        <button
          type="button"
          onClick={() => setShowPasswords((v) => !v)}
          style={{
            background: 'transparent',
            border: 'none',
            color: accentColor,
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
            padding: '4px 6px',
          }}
        >
          {showPasswords ? 'Hide' : 'Show'}
        </button>
      </div>

      <div>
        <label style={labelStyle}>Current Password</label>
        <input
          type={showPasswords ? 'text' : 'password'}
          value={currentPassword}
          onChange={(e) => { setCurrentPassword(e.target.value); setError(''); setSuccess(''); }}
          placeholder="Enter current password"
          autoComplete="current-password"
          style={inputStyle}
        />
      </div>

      <div>
        <label style={labelStyle}>New Password</label>
        <input
          type={showPasswords ? 'text' : 'password'}
          value={newPassword}
          onChange={(e) => { setNewPassword(e.target.value); setError(''); setSuccess(''); }}
          placeholder="Enter new password (min 4 chars)"
          autoComplete="new-password"
          style={inputStyle}
        />
      </div>

      <div>
        <label style={labelStyle}>Confirm New Password</label>
        <input
          type={showPasswords ? 'text' : 'password'}
          value={confirmPassword}
          onChange={(e) => { setConfirmPassword(e.target.value); setError(''); setSuccess(''); }}
          placeholder="Re-enter new password"
          autoComplete="new-password"
          style={inputStyle}
        />
      </div>

      {error && (
        <p style={{ margin: 0, fontSize: '12.5px', color: '#ef4444', lineHeight: 1.4 }}>
          {error}
        </p>
      )}

      {success && (
        <p style={{ margin: 0, fontSize: '12.5px', color: isLight ? '#2f7a4f' : '#10b981', lineHeight: 1.4 }}>
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        style={{
          width: '100%',
          padding: '11px 16px',
          borderRadius: '8px',
          border: 'none',
          backgroundColor: accentColor,
          color: '#ffffff',
          fontSize: '14px',
          fontWeight: 600,
          cursor: loading ? 'not-allowed' : 'pointer',
          opacity: loading ? 0.7 : 1,
        }}
      >
        {loading ? 'Updating Password...' : 'Update Password'}
      </button>
    </form>
  );
}
