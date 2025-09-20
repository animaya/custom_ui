const express = require('express');
const app = express();
const port = 3000;

// Serve static files from public directory
app.use(express.static('public'));

// JSON middleware for non-file requests
app.use('/api', express.json());

// Core API endpoint to start the workflow
app.post('/api/start-workflow', async (req, res) => {
    const n8nWebhookUrl = 'https://rafael-ai.ru/webhook/start-claim'; // Replace with actual webhook URL from n8n
    
    try {
        const response = await fetch(n8nWebhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(req.body)
        });
        
        const data = await response.json();
        res.json(data);
    } catch (error) {
        console.error('Error starting workflow:', error);
        res.status(500).json({ error: 'Failed to start workflow' });
    }
});

// CRITICAL: File upload streaming endpoint - NO FILE STORAGE
app.post('/api/resume-workflow', async (req, res) => {
    const resumeUrl = req.query.resumeUrl;
    
    console.log('📤 Resume workflow request:', {
        resumeUrl: resumeUrl,
        hasBody: !!req.body,
        contentType: req.headers['content-type'],
        contentLength: req.headers['content-length'],
        allHeaders: req.headers
    });
    
    if (!resumeUrl) {
        return res.status(400).json({ error: 'resumeUrl parameter is required' });
    }
    
    if (resumeUrl.includes('[filled at execution time]')) {
        console.error('🚨 Invalid resumeUrl received from frontend:', resumeUrl);
        return res.status(400).json({ error: 'Invalid resumeUrl - frontend sent placeholder text' });
    }
    
    try {
        console.log('🔄 Forwarding to n8n:', resumeUrl);
        
        // Handle multipart form data - extract just the file
        if (req.headers['content-type']?.includes('multipart/form-data')) {
            const multer = require('multer');
            const upload = multer();
            
            // Use multer to parse the multipart data
            upload.single('file')(req, {}, async (err) => {
                if (err || !req.file) {
                    console.error('❌ Failed to parse multipart data:', err);
                    return res.status(400).json({ error: 'Failed to parse file upload' });
                }
                
                console.log('📁 Extracted file:', {
                    originalname: req.file.originalname,
                    mimetype: req.file.mimetype,
                    size: req.file.size
                });
                
                // Send just the file buffer to n8n
                const response = await fetch(resumeUrl, {
                    method: 'POST',
                    body: req.file.buffer,
                    headers: {
                        'Content-Type': req.file.mimetype,
                        'Content-Length': req.file.size.toString()
                    }
                });
                
                console.log('✅ n8n response status:', response.status);
                
                const responseText = await response.text();
                console.log('📄 n8n response body:', responseText);
                
                if (!responseText) {
                    return res.json({ error: 'Empty response from workflow' });
                }
                
                try {
                    const data = JSON.parse(responseText);
                    res.json(data);
                } catch (parseError) {
                    res.status(500).json({ error: 'Invalid JSON response', rawResponse: responseText });
                }
            });
        } else {
            // Stream request body directly to n8n with duplex option
            const response = await fetch(resumeUrl, {
                method: 'POST',
                body: req,           // Pass entire request object - NO FILE STORAGE
                duplex: 'half',      // Required for Node.js streaming
                headers: {
                    'Content-Type': req.headers['content-type'],
                    'Content-Length': req.headers['content-length']
                }
            });
            
            console.log('✅ n8n response status:', response.status);
            
            // Check if response has content
            const responseText = await response.text();
            console.log('📄 n8n response body:', responseText);
            
            if (!responseText) {
                console.log('⚠️ Empty response from n8n - workflow may not have sent response');
                return res.json({ error: 'Empty response from workflow' });
            }
            
            try {
                const data = JSON.parse(responseText);
                res.json(data);
            } catch (parseError) {
                console.error('📝 Failed to parse JSON, raw response:', responseText);
                res.status(500).json({ error: 'Invalid JSON response from workflow', rawResponse: responseText });
            }
        }
    } catch (error) {
        console.error('❌ Error resuming workflow:', error.message);
        console.error('🔍 Full error:', error);
        res.status(500).json({ error: 'Failed to resume workflow: ' + error.message });
    }
});

// JSON data endpoint for non-file resume requests
app.post('/api/resume-workflow-json', async (req, res) => {
    const resumeUrl = req.query.resumeUrl;
    
    if (!resumeUrl) {
        return res.status(400).json({ error: 'resumeUrl parameter is required' });
    }
    
    try {
        const response = await fetch(resumeUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(req.body)
        });
        
        const data = await response.json();
        res.json(data);
    } catch (error) {
        console.error('Error resuming workflow:', error);
        res.status(500).json({ error: 'Failed to resume workflow' });
    }
});

app.listen(port, () => {
    console.log(`🚀 Customer Claims Portal backend running at http://localhost:${port}`);
    console.log('📋 Features:');
    console.log('  ✅ Static file serving from /public');
    console.log('  ✅ n8n workflow integration');
    console.log('  ✅ File streaming proxy (zero storage)');
    console.log('  ✅ JSON data handling');
    console.log('');
    console.log('⚠️  IMPORTANT: Update YOUR_N8N_WEBHOOK_URL_HERE with your actual n8n webhook URL');
});