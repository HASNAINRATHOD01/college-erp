const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, ''); // Empty locally (Vite proxy); set VITE_API_URL in production

class ApiService {
  static getHeaders() {
    const headers = {
      'Content-Type': 'application/json',
    };
    const token = localStorage.getItem('cms_access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  static async request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const headers = { ...this.getHeaders(), ...options.headers };
    const config = { ...options, headers };

    try {
      const response = await fetch(url, config);

      // If unauthorized (401) on a protected endpoint, clear tokens and notify app
      if (response.status === 401 && !endpoint.startsWith('/api/token/')) {
        localStorage.removeItem('cms_access_token');
        localStorage.removeItem('cms_refresh_token');
        localStorage.removeItem('cms_current_user');
        window.dispatchEvent(new Event('auth:unauthorized'));
      }

      if (response.status === 204) {
        return { success: true };
      }

      const rawText = await response.text();
      let data = {};

      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = { message: rawText };
        }
      }

      if (!response.ok) {
        let errorMsg = data.detail || data.message || data.error;
        if (!errorMsg && typeof data === 'object' && data !== null) {
          const formatted = Object.entries(data)
            .map(([field, errs]) => `${field}: ${Array.isArray(errs) ? errs.join(', ') : errs}`)
            .join(' | ');
          if (formatted) errorMsg = formatted;
        }
        throw new Error(errorMsg || response.statusText || 'API error');
      }

      return data;
    } catch (error) {
      console.error(`API Error on ${endpoint}:`, error);
      if (error instanceof TypeError && error.message.includes('fetch')) {
        throw new Error(
          BASE_URL
            ? `Unable to connect to the backend server at ${BASE_URL}. Please try again in a moment.`
            : 'Unable to connect to the backend server. Please ensure Django is running on http://127.0.0.1:8000'
        );
      }
      throw error;
    }
  }

  // Auth endpoints
  static async login(username, password) {
    const data = await this.request('/api/token/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });

    if (data?.access) {
      localStorage.setItem('cms_access_token', data.access);
      if (data.refresh) {
        localStorage.setItem('cms_refresh_token', data.refresh);
      }
    } else {
      throw new Error(data?.detail || data?.message || 'Invalid login response from the server.');
    }

    return data;
  }

  static async getMe() {
    return this.request('/api/users/me/');
  }

  static async changePassword(currentPassword, newPassword, confirmPassword) {
    return this.request('/api/users/change-password/', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      }),
    });
  }

  // Students endpoints
  static async getStudents() {
    return this.request('/api/students/');
  }

  static async createStudent(payload) {
    return this.request('/api/students/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async deleteStudent(id) {
    return this.request(`/api/students/${id}/`, {
      method: 'DELETE',
    });
  }

  // Faculty endpoints
  static async getFaculty() {
    return this.request('/api/faculty/');
  }

  static async createFaculty(payload) {
    return this.request('/api/faculty/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async deleteFaculty(id) {
    return this.request(`/api/faculty/${id}/`, {
      method: 'DELETE',
    });
  }

  // Attendance endpoints
  static async getAttendance(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/api/attendance/${query ? `?${query}` : ''}`);
  }

  static async markAttendance(payload) {
    return this.request('/api/attendance/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async parseUploadResponse(response, fallbackMessage) {
    if (response.status === 401) {
      localStorage.removeItem('cms_access_token');
      localStorage.removeItem('cms_refresh_token');
      localStorage.removeItem('cms_current_user');
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    const rawText = await response.text();
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { message: rawText };
      }
    }

    if (!response.ok) {
      let errorMsg = data.detail || data.message || data.error;
      if (!errorMsg && typeof data === 'object' && data !== null) {
        const formatted = Object.entries(data)
          .map(([field, errs]) => `${field}: ${Array.isArray(errs) ? errs.join(', ') : errs}`)
          .join(' | ');
        if (formatted) errorMsg = formatted;
      }
      throw new Error(errorMsg || response.statusText || fallbackMessage);
    }

    return data;
  }

  static async uploadAttendanceCSV(formData) {
    const token = localStorage.getItem('cms_access_token');
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/api/attendance/bulk-upload/`, {
      method: 'POST',
      headers,
      body: formData
    });
    return this.parseUploadResponse(response, 'CSV upload failed');
  }

  // Timetable endpoints
  static async getTimetable(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/api/timetable/${query ? `?${query}` : ''}`);
  }

  static async uploadTimetableImage(formData) {
    const token = localStorage.getItem('cms_access_token');
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/api/timetable/upload-image/`, {
      method: 'POST',
      headers,
      body: formData
    });
    return this.parseUploadResponse(response, 'Image upload failed');
  }

  static async getLatestTimetableImage() {
    return this.request('/api/timetable/latest-image/');
  }

  static async deleteTimetableImage() {
    return this.request('/api/timetable/delete-image/', {
      method: 'DELETE',
    });
  }

  static async createTimetableSlot(payload) {
    return this.request('/api/timetable/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Marks endpoints
  static async getMarks(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/api/marks/${query ? `?${query}` : ''}`);
  }

  static async createOrUpdateMark(payload, id = null) {
    const url = id ? `/api/marks/${id}/` : '/api/marks/';
    const method = id ? 'PUT' : 'POST';
    return this.request(url, {
      method,
      body: JSON.stringify(payload),
    });
  }

  // Notices endpoints
  static async getNotices() {
    return this.request('/api/notices/');
  }

  static async createNotice(payload) {
    return this.request('/api/notices/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async deleteNotice(id) {
    return this.request(`/api/notices/${id}/`, {
      method: 'DELETE',
    });
  }

  // Assignments endpoints
  static async getAssignments() {
    return this.request('/api/assignments/');
  }

  static async createAssignment(payload) {
    return this.request('/api/assignments/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async deleteAssignment(id) {
    return this.request(`/api/assignments/${id}/`, {
      method: 'DELETE',
    });
  }

  // AI Predictor endpoints
  static async predictPerformance(studentId) {
    return this.request('/api/predict/', {
      method: 'POST',
      body: JSON.stringify({ student_id: studentId }),
    });
  }

  static async getPredictionHistory() {
    return this.request('/api/predict/history/');
  }
}

export default ApiService;
