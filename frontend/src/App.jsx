import { useState, useEffect } from 'react'
import './App.css'
import Landing from './Landing'
import AdminDashboard from './AdminDashboard'
import FacultyDashboard from './FacultyDashboard'
import StudentDashboard from './StudentDashboard'
function App() {
  const [user, setUser] = useState(null)

  useEffect(() => {
    const session = localStorage.getItem('cms_current_user')
    const token = localStorage.getItem('cms_access_token')
    if (session && token) {
      try {
        setUser(JSON.parse(session))
      } catch (e) {
        console.error('Error parsing session:', e)
        localStorage.removeItem('cms_current_user')
      }
    } else if (session) {
      localStorage.removeItem('cms_current_user')
    }

    const handleUnauthorized = () => setUser(null)
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  const handleLogin = (sessionUser) => {
    setUser(sessionUser)
  }

  const handleLogout = () => {
    localStorage.removeItem('cms_current_user')
    localStorage.removeItem('cms_access_token')
    localStorage.removeItem('cms_refresh_token')
    setUser(null)
  }

  return (
    <>
      {user && user.role === 'admin' ? (
        <AdminDashboard user={user} onLogout={handleLogout} />
      ) : user && user.role === 'faculty' ? (
        <FacultyDashboard user={user} onLogout={handleLogout} />
      ) : user ? (
        <StudentDashboard user={user} onLogout={handleLogout} />
      ) : (
        <Landing onLogin={handleLogin} />
      )}
    </>
  )
}

export default App

