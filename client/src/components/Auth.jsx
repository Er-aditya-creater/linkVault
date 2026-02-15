import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Lock, User, ArrowRight, AlertTriangle } from 'lucide-react';

const Auth = ({ type }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(''); // New state for error messages
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleAuth = async (e) => {
    e.preventDefault();
    setError(''); // Clear previous errors
    setLoading(true);
    
    try {
      const endpoint = type === 'login' ? 'http://localhost:3000/api/auth/login' : 'http://localhost:3000/api/auth/register';
      const res = await axios.post(endpoint, { email, password });
      
      if (type === 'login') {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('email', res.data.email);
        window.location.href = '/dashboard'; // Redirect to dashboard
      } else {
        alert('Registration successful! Please login.');
        navigate('/login');
      }
    } catch (err) {
      // Set the error message to state instead of alert
      setError(err.response?.data?.error || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <form onSubmit={handleAuth} className="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-sm border border-gray-700">
        <h2 className="text-2xl font-bold text-white mb-6 text-center">
            {type === 'login' ? 'Welcome Back' : 'Create Account'}
        </h2>
        
        {/* ERROR MESSAGE DISPLAY */}
        {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/50 rounded flex items-center gap-2 text-red-400 text-sm">
                <AlertTriangle size={16} />
                <span>{error}</span>
            </div>
        )}

        <div className="mb-4">
          <label className="text-gray-400 text-sm mb-1 block">Email</label>
          <div className="flex items-center bg-gray-900 rounded p-2 border border-gray-700 focus-within:border-blue-500 transition">
            <User size={16} className="text-gray-500 mr-2"/>
            <input 
                className="bg-transparent flex-1 text-white outline-none" 
                type="email" 
                required 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                placeholder="name@example.com"
            />
          </div>
        </div>
        
        <div className="mb-6">
          <label className="text-gray-400 text-sm mb-1 block">Password</label>
          <div className="flex items-center bg-gray-900 rounded p-2 border border-gray-700 focus-within:border-blue-500 transition">
            <Lock size={16} className="text-gray-500 mr-2"/>
            <input 
                className="bg-transparent flex-1 text-white outline-none" 
                type="password" 
                required 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                placeholder="••••••••"
            />
          </div>
        </div>

        <button 
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2 rounded font-bold transition flex items-center justify-center gap-2"
        >
          {loading ? 'Processing...' : (type === 'login' ? 'Login' : 'Sign Up')} 
          {!loading && <ArrowRight size={16}/>}
        </button>

        <p className="mt-4 text-center text-gray-500 text-sm">
          {type === 'login' ? "Don't have an account? " : "Already have an account? "}
          <a href={type === 'login' ? '/register' : '/login'} className="text-blue-400 hover:underline">
            {type === 'login' ? 'Sign Up' : 'Login'}
          </a>
        </p>
      </form>
    </div>
  );
};

export default Auth;