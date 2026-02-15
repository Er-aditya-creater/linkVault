import { Link, useNavigate } from 'react-router-dom';

const Navbar = () => {
  const navigate = useNavigate();
  const email = localStorage.getItem('email');

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('email');
    navigate('/login');
  };

  return (
    <nav className="fixed top-0 w-full bg-gray-900/90 backdrop-blur border-b border-gray-800 p-4 z-50">
      <div className="max-w-4xl mx-auto flex justify-between items-center">
        <Link to="/" className="text-xl font-bold text-blue-500 tracking-tighter">LinkVault</Link>
        <div className="flex gap-4 items-center">
          {email ? (
            <>
              <Link to="/dashboard" className="text-gray-300 hover:text-white text-sm">Dashboard</Link>
              <button onClick={handleLogout} className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded text-xs text-white">Logout</button>
            </>
          ) : (
            <Link to="/login" className="text-blue-400 hover:text-blue-300 text-sm">Login</Link>
          )}
        </div>
      </div>
    </nav>
  );
};
export default Navbar;