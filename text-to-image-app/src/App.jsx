import { useState } from 'react';
import './App.css';

// Config: Use VITE_API_URL from .env in production, fallback to proxy /api in dev
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Creating your masterpiece...');
  const [generatedImage, setGeneratedImage] = useState(null);
  const [error, setError] = useState(null);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    setError(null);
    setStatusMessage('Connecting to server...');

    try {
      // DEBUG: Log the actual URL being called to help diagnose deployment issues
      const targetUrl = `${API_BASE_URL}/api/generate`;
      console.log(`[API Call] Fetching from: ${targetUrl}`);

      // Simulate status updates for better UX when backend is sleeping (Render free tier)
      const statusTimer = setTimeout(() => {
        setStatusMessage('Server is waking up, please wait...');
      }, 3000);

      const response = await fetch(targetUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      clearTimeout(statusTimer);
      setStatusMessage('Model is processing your request...');

      // BULLETPROOF PARSING: Read as text first to handle empty/invalid bodies gracefully
      const responseText = await response.text();
      
      if (!responseText) {
        throw new Error(`The server returned an empty response (Status: ${response.status}). This usually happens when the backend URL is incorrect or the server timed out.`);
      }

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        console.error("Non-JSON response received:", responseText);
        throw new Error(`Server returned a non-JSON response (${response.status}). Please check if your VITE_API_URL is set correctly in Netlify.`);
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseErr) {
        console.error("JSON Parse Error:", parseErr, "Response Text:", responseText);
        throw new Error("The server response could not be understood. Technical error: Unexpected end of JSON input.");
      }

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to generate image. Please try again.");
      }

      setGeneratedImage(data.image);
    } catch (err) {
      console.error("Error generating image:", err);
      // Fallback message for network errors (likely CORS or Server Down)
      if (err.message === 'Failed to fetch') {
        setError("Could not connect to the API. Please ensure the backend is running and CORS is configured.");
      } else {
        setError(err.message);
      }
    } finally {
      setIsGenerating(false);
      setStatusMessage('Creating your masterpiece...');
    }
  };

  return (
    <>
      <form className="input-section" onSubmit={handleGenerate}>
        <div className="input-wrapper">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe what you want to see..."
            className="prompt-input"
            disabled={isGenerating}
          />
          <button 
            type="submit" 
            className={`generate-btn ${isGenerating ? 'generating' : ''}`} 
            disabled={isGenerating || !prompt.trim()}
          >
            {isGenerating ? (
              <>
                <span className="loader"></span>
                Processing...
              </>
            ) : (
              'Generate'
            )}
          </button>
        </div>
      </form>

      <div className="display-section">
        {isGenerating && (
          <div className="loading-state">
            <div className="sparkle"></div>
            <p>{statusMessage}</p>
            <p style={{ fontSize: '0.8rem', opacity: 0.7 }}>This may take up to 60 seconds on the first run</p>
          </div>
        )}
        {error && !isGenerating && (
          <div className="error-state">
            <div style={{ fontSize: '2rem', marginBottom: '10px' }}>⚠️</div>
            <p className="error-text">{error}</p>
            <button 
              onClick={() => setError(null)} 
              className="retry-hint-btn"
              style={{ marginTop: '15px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.9rem' }}
            >
              Try Again
            </button>
          </div>
        )}
        {!isGenerating && !error && generatedImage && (
          <div className="image-result pulse-in">
            <img src={generatedImage} alt={prompt} className="result-img" />
          </div>
        )}
        {!isGenerating && !error && !generatedImage && (
          <div className="empty-state">
            <div className="placeholder-icon">✧</div>
            <p>Your creation will appear here</p>
          </div>
        )}
      </div>
    </>
  );
}

function TextGenerator() {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [response, setResponse] = useState('');
  const [error, setError] = useState(null);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsGenerating(true);
    setResponse('');
    setError(null);

    try {
      const query = encodeURIComponent(prompt.trim());
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${query}`);

      if (res.status === 404) {
        setResponse("Hmm, I couldn't find a specific knowledge article matching that exact prompt. Try searching for a known subject, historical event, or concept!");
        setIsGenerating(false);
        return;
      }

      // BULLETPROOF PARSING: Added same safety logic as ImageGenerator
      const responseText = await res.text();
      
      if (!responseText) {
        throw new Error(`The Knowledge API returned an empty response (Status: ${res.status}).`);
      }

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        console.error("Non-JSON Knowledge API response:", responseText);
        throw new Error(`Knowledge API returned a non-JSON response (${res.status}). Service might be temporarily unavailable.`);
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseErr) {
        throw new Error("The Knowledge API response could not be understood. Technical error: Unexpected end of JSON input.");
      }

      if (data.extract) {
        setResponse(data.extract);
      } else {
        setResponse("Received an empty summary from the Knowledge API.");
      }
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <form className="input-section" onSubmit={handleGenerate}>
        <div className="input-wrapper text-area-wrapper">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask me anything or give me a prompt..."
            className="prompt-input textarea-input"
            disabled={isGenerating}
            rows={3}
          />
          <button type="submit" className={`generate-btn ${isGenerating ? 'generating' : ''}`} disabled={isGenerating || !prompt.trim()}>
            {isGenerating ? <><span className="loader"></span>Processing...</> : 'Generate Text'}
          </button>
        </div>
      </form>

      <div className="display-section text-display">
        {isGenerating && (
          <div className="loading-state">
            <div className="sparkle"></div>
            <p>Crafting response...</p>
          </div>
        )}
        {error && !isGenerating && (
          <div className="error-state">
            <div style={{ fontSize: '2rem', marginBottom: '10px' }}>⚠️</div>
            <p>{error}</p>
          </div>
        )}
        {!isGenerating && !error && response && (
          <div className="text-result">
            <div className="response-content">
              {response.split('\n').map((line, i) => (
                <p key={i} style={{ minHeight: line ? 'auto' : '1rem' }}>{line}</p>
              ))}
            </div>
          </div>
        )}
        {!isGenerating && !error && !response && (
          <div className="empty-state">
            <div className="placeholder-icon">✎</div>
            <p>Your AI-generated text will appear here</p>
          </div>
        )}
      </div>
    </>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState('image'); // 'image' or 'text'

  return (
    <div className="app-container">
      <main className="generator-card">
        <header className="header">
          <h1>AI Studio</h1>
          <p>Transform your imagination into visual reality or text.</p>
        </header>

        <div className="tab-container">
          <button 
            className={`tab-btn ${activeTab === 'image' ? 'active' : ''}`}
            onClick={() => setActiveTab('image')}
          >
            Image Generator
          </button>
          <button 
            className={`tab-btn ${activeTab === 'text' ? 'active' : ''}`}
            onClick={() => setActiveTab('text')}
          >
            Text Generator
          </button>
        </div>

        {activeTab === 'image' ? <ImageGenerator /> : <TextGenerator />}
      </main>
    </div>
  );
}

export default App;
