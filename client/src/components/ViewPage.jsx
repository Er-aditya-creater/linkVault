import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Download, AlertTriangle, FileText, Lock, Eye } from 'lucide-react';

const ViewPage = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [isProtected, setIsProtected] = useState(false);

  const fetchData = async (pwd = null) => {
    try {
      const res = await axios.post(`http://localhost:3000/api/view/${id}`, { password: pwd });
      setData(res.data);
      setError('');
      setIsProtected(false);
    } catch (err) {
      if (err.response?.status === 401) setIsProtected(true);
      else if (err.response?.status === 403) setError('Incorrect Password');
      else if (err.response?.status === 410) setError('This link has expired or reached its view limit.');
      else setError('Link invalid or broken.');
    }
  };

  useEffect(() => { fetchData(); }, [id]);

  if (error) return <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-red-500"><AlertTriangle size={48} /><p className="mt-4">{error}</p></div>;

  if (isProtected) return (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-4">
        <div className="bg-gray-800 p-8 rounded-xl shadow-lg w-full max-w-sm text-center">
            <Lock size={48} className="mx-auto text-blue-500 mb-4"/>
            <h2 className="text-white text-xl font-bold mb-4">Password Required</h2>
            <input type="password" className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-white mb-4" placeholder="Enter Password" value={password} onChange={(e)=>setPassword(e.target.value)}/>
            <button onClick={() => fetchData(password)} className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700">Unlock</button>
        </div>
    </div>
  );

  if (!data) return <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center pt-20 p-4 text-white">
      <div className="w-full max-w-2xl bg-gray-800 p-8 rounded-xl border border-gray-700 shadow-2xl">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-blue-400 flex items-center gap-2">{data.type==='text'?<FileText/>:<Download/>}{data.type==='text'?'Secure Text':'Secure File'}</h2>
            <span className="text-xs bg-gray-700 px-2 py-1 rounded text-gray-300 flex items-center gap-1"><Eye size={12}/> Views: {data.views} {data.maxViews ? `/ ${data.maxViews}` : ''}</span>
        </div>
        {data.type === 'text' ? (
          <div className="bg-gray-900 p-4 rounded-lg overflow-auto border border-gray-700"><pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono">{data.content}</pre></div>
        ) : (
          <div className="text-center py-10 bg-gray-900 rounded-lg border border-gray-700">
            <p className="text-gray-300 mb-4">File: <span className="text-white font-semibold">{data.originalName}</span></p>
            <a href={`http://localhost:3000/api/download/${data.id}`} className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg transition"><Download size={20} /> Download</a>
          </div>
        )}
      </div>
    </div>
  );
};
export default ViewPage;