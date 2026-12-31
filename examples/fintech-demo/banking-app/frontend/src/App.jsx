import { useState, useEffect } from 'react'
import axios from 'axios'

const API_BASE = 'http://localhost:3000'

function errorMessage(err) {
  return err.response?.data?.error || err.message || 'request failed'
}

function App() {
  const [balance, setBalance] = useState(0)
  const [token, setToken] = useState(localStorage.getItem('token') || '')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return
    axios.get(`${API_BASE}/balance/user1`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(res => {
      setBalance(res.data.balance)
      setError('')
    }).catch(err => {
      setError(errorMessage(err))
    })
  }, [token])

  const login = async () => {
    try {
      const res = await axios.post(`${API_BASE}/login`, { id: 'user1' })
      setToken(res.data.token)
      localStorage.setItem('token', res.data.token)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    setToken('')
    setBalance(0)
  }

  const makePayment = async (amount) => {
    if (!token) return
    try {
      await axios.post(`${API_BASE}/payments`, { amount: Number(amount), to: 'user2' }, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const res = await axios.get(`${API_BASE}/balance/user1`, { headers: { Authorization: `Bearer ${token}` } })
      setBalance(res.data.balance)
      setError('')
    } catch (err) {
      setError('Payment failed: ' + errorMessage(err))
    }
  }

  return (
    <div style={{ padding: '20px' }}>
      <h1>Personal Banking Dashboard</h1>
      {error && <p style={{ color: '#b00020' }}>{error}</p>}
      {!token ? (
        <button onClick={login}>Login</button>
      ) : (
        <div>
          <p>Balance: ${balance}</p>
          <input type="number" placeholder="Amount" id="amount" />
          <button onClick={() => makePayment(document.getElementById('amount').value)}>Pay</button>
          <button onClick={logout}>Logout</button>
        </div>
      )}
    </div>
  )
}

export default App
