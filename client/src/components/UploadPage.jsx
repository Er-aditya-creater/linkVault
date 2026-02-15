import { useState } from 'react';
import axios from 'axios';
import { Upload, FileText, Clock, Shield, Eye, Copy } from 'lucide-react'; // Removed Trash2 icon

const UploadPage = () => {
  const [mode, setMode] = useState('text');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [expiry, setExpiry] = useState(10);
  const [password, setPassword] = useState('');
  const [maxViews, setMaxViews] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    setLoading(true);

    // --- NEW: FRONTEND TYPE VALIDATION ---
    if (mode === 'file' && file) {
        const blockedExtensions = ['.exe', '.sh', '.bat', '.js', '.php', '.pl', '.py', '.jar', '.vbs', '.msi', '.bin', '.cmd'];
        const fileName = file.name.toLowerCase();
        
        // Check if file ends with any blocked extension
        const isBlocked = blockedExtensions.some(ext => fileName.endsWith(ext));
        
        if (isBlocked) {
            alert("Security Error: Executable files (.exe, .bat, .sh, etc.) are not allowed.");
            setLoading(false);
            return; // STOP HERE
        }
    }
    // -------------------------------------

    const formData = new FormData();
    formData.append('type', mode);
    formData.append('expiryMinutes', expiry);
    
    if (password) formData.append('password', password);
    if (maxViews) formData.append('maxViews', maxViews);

    if (mode === 'text') {
      formData.append('text', text);
    } else {
      if (!file) {
          alert('Please select a file first!');
          setLoading(false);
          return;
      }
      formData.append('file', file);
    }

    try {
      const token = localStorage.getItem('token');
      const res = await axios.post('http://localhost:3000/api/upload', formData, {
        headers: { 
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`
        }
      });
      setResult(res.data);
    } catch (err) {
      alert('Upload failed: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <h1 className="text-4xl font-bold mb-8 text-blue-500 tracking-tighter">
        LinkVault <span className="text-sm text-gray-500 font-normal">Pro</span>
      </h1>
      
      <div className="w-full max-w-md bg-gray-800 p-6 rounded-xl shadow-2xl border border-gray-700">
        
        {/* Toggle Mode Buttons */}
        <div className="flex bg-gray-700 rounded-lg p-1 mb-6">
          <button 
            onClick={() => {setMode('text'); setResult(null);}}
            className={`flex-1 py-2 rounded-md flex justify-center items-center gap-2 transition ${mode === 'text' ? 'bg-blue-600 text-white' : 'text-gray-400'}`}
          >
            <FileText size={18} /> Text
          </button>
          <button 
            onClick={() => {setMode('file'); setResult(null);}}
            className={`flex-1 py-2 rounded-md flex justify-center items-center gap-2 transition ${mode === 'file' ? 'bg-blue-600 text-white' : 'text-gray-400'}`}
          >
            <Upload size={18} /> File
          </button>
        </div>

        {/* Input Area */}
        {mode === 'text' ? (
          <textarea 
            className="w-full h-32 bg-gray-900 border border-gray-600 rounded-lg p-3 text-sm focus:outline-none focus:border-blue-500 text-white resize-none"
            placeholder="Paste your secret text or code here..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        ) : (
          <div className="h-32 border-2 border-dashed border-gray-600 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-blue-500 transition relative">
            <input 
              type="file" 
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
              onChange={(e) => setFile(e.target.files[0])} 
            />
            <div className="flex flex-col items-center pointer-events-none">
              <Upload size={32} className="mb-2" />
              <span className="text-sm px-4 text-center">
                {file ? file.name : "Click to select file (Max 10MB)"}
              </span>
            </div>
          </div>
        )}

        {/* Advanced Settings Grid */}
        <div className="grid grid-cols-2 gap-4 mt-4">
            <div>
                <label className="text-xs text-gray-400 flex items-center gap-1 mb-1">
                    <Clock size={12}/> Expires In
                </label>
                <select 
                    className="w-full bg-gray-900 border border-gray-600 rounded px-2 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                >
                    <option value="1">1 Minute</option>
                    <option value="5">5 Minutes</option>
                    <option value="10">10 Minutes</option>
                    <option value="60">1 Hour</option>
                    <option value="1440">1 Day</option>
                </select>
            </div>

            <div>
                <label className="text-xs text-gray-400 flex items-center gap-1 mb-1">
                    <Eye size={12}/> View Limit
                </label>
                <input 
                    type="number" 
                    placeholder="Unlimited" 
                    min="1"
                    name="viewLimit_custom_field" 
                    autoComplete="off"
                    className="w-full bg-gray-900 border border-gray-600 rounded px-2 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                    value={maxViews}
                    onChange={(e) => setMaxViews(e.target.value)} 
                />
            </div>
        </div>

        <div className="mt-4">
             <label className="text-xs text-gray-400 flex items-center gap-1 mb-1">
                <Shield size={12}/> Password (Optional)
             </label>
             <input 
                type="password" 
                placeholder="Set a password for extra security..." 
                name="new_link_password"
                autoComplete="new-password"
                className="w-full bg-gray-900 border border-gray-600 rounded px-2 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                value={password}
                onChange={(e) => setPassword(e.target.value)} 
             />
        </div>

        <button 
          onClick={handleUpload}
          disabled={loading || (mode === 'text' && !text) || (mode === 'file' && !file)}
          className="w-full mt-6 bg-blue-600 hover:bg-blue-700 py-3 rounded-lg font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-lg shadow-blue-900/20"
        >
          {loading ? 'Securing...' : 'Create Secure Link'}
        </button>

        {/* Results Section - DELETE SECTION REMOVED */}
        {result && (
          <div className="mt-6 space-y-3 animate-fade-in">
            {/* Share Link ONLY */}
            <div className="p-3 bg-gray-900 rounded border border-green-900/50 relative group">
                <p className="text-xs text-green-400 mb-1 font-bold">SHARE LINK</p>
                <div className="flex items-center gap-2">
                    <input 
                        readOnly 
                        value={result.url} 
                        className="bg-transparent flex-1 text-sm text-gray-300 outline-none font-mono" 
                    />
                    <button 
                        onClick={() => navigator.clipboard.writeText(result.url)}
                        className="p-1 hover:bg-gray-800 rounded transition"
                        title="Copy to clipboard"
                    >
                        <Copy size={16} className="text-gray-400 hover:text-white"/>
                    </button>
                </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UploadPage;