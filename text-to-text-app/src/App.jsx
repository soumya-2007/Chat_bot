import { useState } from 'react';
import './App.css';

function App() {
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
      // Using Mixtral-8x7B as a standard text-to-text generative model
      const res = await fetch(
        "https://api-inference.huggingface.co/models/mistralai/Mixtral-8x7B-Instruct-v0.1",
        {
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${import.meta.env.VITE_HF_TOKEN}`
          },
          method: "POST",
          body: JSON.stringify({ 
            inputs: `[INST] ${prompt} [/INST]`,
            parameters: { max_new_tokens: 500, return_full_text: false }
          }),
        }
      );

      if (!res.ok) {
        throw new Error(`API Error (${res.status}): Model may be loading or rate limited.`);
      }

      const result = await res.json();
      
      if (Array.isArray(result) && result[0]?.generated_text) {
        setResponse(result[0].generated_text);
      } else if (result.error) {
        throw new Error(result.error);
      } else {
        setResponse("Got an unexpected response format from the API.");
      }
    } catch (err) {
      console.error("Error generating text:", err);
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="app-container">
      <main className="generator-card text-mode">
        <header className="header">
          <h1>AI Text Generator</h1>
          <p>Supercharge your ideas with advanced Language Models.</p>
        </header>

        <form className="input-section" onSubmit={handleGenerate}>
          <div className="input-wrapper text-area-wrapper">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask me anything or give me a prompt..."
              className="prompt-input textarea-input"
              disabled={isGenerating}
              rows={4}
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
                'Generate Text'
              )}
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
                  <p key={i}>{line}</p>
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
      </main>
    </div>
  );
}

export default App;
