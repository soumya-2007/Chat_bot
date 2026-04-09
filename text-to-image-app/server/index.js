require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;
const HF_TOKEN = process.env.HF_TOKEN;
const FRONTEND_URL = process.env.FRONTEND_URL || '*'; // Fallback to '*' for dev, but recommend setting this in prod

// Improved CORS config for production
app.use(cors({
    origin: FRONTEND_URL === '*' ? '*' : [FRONTEND_URL, 'http://localhost:5173', 'http://localhost:5177'],
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Health check endpoint for monitoring/uptime (Render/cron-job.org)
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function queryHuggingFace(prompt, retries = 5) {
    const url = "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell";
    let delay = 5000;
    
    for (let i = 0; i < retries; i++) {
        try {
            console.log(`[Attempt ${i + 1}] Generating image: "${prompt.substring(0, 30)}..."`);
            const response = await axios.post(
                url,
                { inputs: prompt },
                {
                    headers: {
                        Authorization: `Bearer ${HF_TOKEN}`,
                        "Content-Type": "application/json",
                        "Accept": "*/*",
                    },
                    responseType: 'arraybuffer',
                    timeout: 45000 // 45s timeout for large models
                }
            );

            const contentType = response.headers['content-type'];
            if (contentType && contentType.includes('application/json')) {
                const errorData = JSON.parse(Buffer.from(response.data).toString());
                if (errorData.error && (errorData.error.includes('loading') || errorData.error.includes('estimated_time'))) {
                    const waitTime = errorData.estimated_time ? Math.min(errorData.estimated_time * 1000, 20000) : delay;
                    console.log(`Model loading. Waiting ${waitTime/1000}s...`);
                    await sleep(waitTime);
                    continue;
                }
                throw new Error(errorData.error || 'API returned JSON error instead of image');
            }

            return response.data;
        } catch (error) {
            // Check for 503 (Loading) or 429 (Rate Limit)
            const status = error.response?.status;
            if (status === 503 || status === 429 || error.code === 'ECONNABORTED') {
                const reason = status === 429 ? 'Rate limited' : (status === 503 ? 'Model loading' : 'Timeout');
                console.log(`${reason}. Retrying in ${delay/1000}s...`);
                await sleep(delay);
                delay *= 2; // Exponential backoff
                continue;
            }
            
            if (error.response && error.response.data) {
                const errorText = Buffer.from(error.response.data).toString();
                let errorMessage;
                try {
                    const errorJson = JSON.parse(errorText);
                    errorMessage = errorJson.error || 'Hugging Face API Error';
                } catch (e) {
                    errorMessage = `API Error ${status}: ${errorText.substring(0, 100)}`;
                }
                throw new Error(errorMessage);
            }
            throw new Error(error.message || 'Connection to Hugging Face failed');
        }
    }
    throw new Error('Hugging Face model is taking too long to load. Please try again in 1 minute.');
}

app.post('/api/generate', async (req, res) => {
    try {
        const { prompt } = req.body;

        if (!prompt || !prompt.trim()) {
            return res.status(400).json({ success: false, error: 'Prompt is required' });
        }

        const imageData = await queryHuggingFace(prompt);
        const base64Image = Buffer.from(imageData).toString('base64');
        
        // Final sanity check
        if (!base64Image) {
            throw new Error('Generated image data is empty');
        }

        res.json({ 
            success: true,
            image: `data:image/png;base64,${base64Image}`
        });
    } catch (error) {
        console.error('API /generate failure:', error.message);
        
        // ALWAYS return JSON, even for unexpected crashes
        res.status(error.status || 500).json({ 
            success: false, 
            error: error.message || 'An internal server error occurred',
            type: error.name || 'Error'
        });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend server running on http://0.0.0.0:${PORT}`);
    console.log(`Allowing frontend requests from: ${FRONTEND_URL}`);
});
