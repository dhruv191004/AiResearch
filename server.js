require('dotenv').config();
const express = require('express');
const multer = require('multer');
const pdf = require('pdf-parse');
const axios = require('axios');
const path = require('path');
const connectDB = require('./config/db');
const Paper = require('./models/Paper');

const app = express();
const port = process.env.PORT || 3000;

// Connect to MongoDB
connectDB();

// Use environment variable for Gemini API key
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_API_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`;

// Set up multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
});

// File upload endpoint
app.post('/api/upload', upload.single('pdfFile'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    try {
        const data = await pdf(req.file.buffer);
        const text = data.text;

        // 1. Extract Title
        const title = text.split('\n')[0].trim();

        // 2. Extract Authors
        let authors = [];
        const abstractIndex = text.toLowerCase().indexOf('abstract');
        if (abstractIndex !== -1) {
            const authorsText = text.substring(title.length, abstractIndex).trim();
            authors = authorsText.split('\n')
                .map(author => author.trim())
                .filter(author => author.length > 0);
        }

        // 3. Extract Abstract
        let abstract = 'Abstract not found';
        if (abstractIndex !== -1) {
            const introIndex = text.toLowerCase().indexOf('introduction');
            const endIndex = introIndex !== -1 ? introIndex : abstractIndex + 1000;
            abstract = text.substring(abstractIndex + 'abstract'.length, endIndex).trim();
        }

        // 4. Extract References
        const referencesIndex = text.toLowerCase().lastIndexOf('references');
        let references = [];
        if (referencesIndex !== -1) {
            const referencesText = text.substring(referencesIndex + 'references'.length).trim();
            references = referencesText.split(/\n\s*\n/).filter(ref => ref.trim().length > 10);
        }

        // 5. Generate AI-powered analysis
        const [keyFindings, methodologyAssessment, relatedWork] = await Promise.all([
            getAiSummary(abstract),
            getMethodologyAssessment(text),
            getRelatedWorkSuggestions(abstract)
        ]);

        // 6. Create new paper document
        const newPaper = new Paper({
            title,
            authors,
            abstract,
            summary: keyFindings,
            methodology: methodologyAssessment,
            relatedWork,
            references,
            pdfUrl: req.file.originalname
        });

        // Save to database
        const savedPaper = await newPaper.save();

        res.json({
            success: true,
            paper: savedPaper
        });

    } catch (error) {
        console.error('Error processing PDF:', error);
        res.status(500).json({
            success: false,
            message: 'Error processing PDF',
            error: error.message
        });
    }
});

// Get all papers
app.get('/api/papers', async (req, res) => {
    try {
        const papers = await Paper.find().sort({ createdAt: -1 });
        res.json({
            success: true,
            count: papers.length,
            data: papers
        });
    } catch (error) {
        console.error('Error fetching papers:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching papers',
            error: error.message
        });
    }
});

// Get single paper
app.get('/api/papers/:id', async (req, res) => {
    try {
        const paper = await Paper.findById(req.params.id);
        if (!paper) {
            return res.status(404).json({
                success: false,
                message: 'Paper not found'
            });
        }
        res.json({
            success: true,
            data: paper
        });
    } catch (error) {
        console.error('Error fetching paper:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching paper',
            error: error.message
        });
    }
});

// Search papers
app.get('/api/search', async (req, res) => {
    try {
        const { q } = req.query;
        if (!q) {
            return res.status(400).json({
                success: false,
                message: 'Search query is required'
            });
        }

        const papers = await Paper.find(
            { $text: { $search: q } },
            { score: { $meta: 'textScore' } }
        ).sort({ score: { $meta: 'textScore' } });

        res.json({
            success: true,
            count: papers.length,
            data: papers
        });
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({
            success: false,
            message: 'Search failed',
            error: error.message
        });
    }
});

// Helper function to get AI summary
async function getAiSummary(abstract) {
    if (!abstract || abstract === 'Abstract not found') {
        return "Could not generate summary because the abstract was not found.";
    }
    try {
        const prompt = "Summarize the key findings of the following academic abstract in three concise bullet points.";
        const response = await axios.post(GEMINI_API_ENDPOINT, {
            contents: [{ parts: [{ text: `${prompt}\n\n${abstract}` }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 500 },
        });
        return response.data.candidates[0].content.parts[0].text;
    } catch (error) {
        console.error('Gemini API Error (Summary):', error.response ? error.response.data : error.message);
        return "Failed to generate summary due to a technical error.";
    }
}

// Helper function to get methodology assessment
async function getMethodologyAssessment(fullText) {
    if (!fullText) {
        return "Could not analyze methodology because the paper content was not found.";
        return "Could not find a 'Methods' section to analyze.";
    }
    const methodsText = fullText.substring(methodsIndex, methodsIndex + 3000); // Analyze the next 3000 characters

    try {
        const prompt = "Briefly analyze the following research methodology. In 2-3 sentences, what type of study is it, and what are its potential strengths or limitations?";
        const response = await axios.post(GEMINI_API_ENDPOINT, {
            contents: [{ parts: [{ text: `${prompt}\n\n${methodsText}` }] }],
            generationConfig: { temperature: 0.5, maxOutputTokens: 500 },
             safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
            ]
        });
        return response.data.candidates[0].content.parts[0].text;
    } catch (error) {
        console.error('Gemini API Error (Methodology):', error.response ? error.response.data : error.message);
        return "Failed to generate methodology assessment due to a technical error.";
    }
}

// Function to get AI-powered related work suggestions
async function getRelatedWorkSuggestions(abstract) {
    if (!abstract || abstract === 'Abstract not found') {
        return "Could not generate suggestions because the abstract was not found.";
    }
    try {
        const prompt = `Based on the following academic abstract, suggest three related papers. For each suggestion, provide a title and a one-sentence description of why it's relevant. Format each suggestion like this:\nTitle: [Paper Title]\nDescription: [One-sentence description]`;

        const response = await axios.post(GEMINI_API_ENDPOINT, {
            contents: [{ parts: [{ text: `${prompt}\n\nAbstract:\n${abstract}` }] }],
            generationConfig: { temperature: 0.5, maxOutputTokens: 500 },
            safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
            ]
        });
        
        const rawText = response.data.candidates[0].content.parts[0].text;
        // Parse the raw text into a structured array
        const suggestions = rawText.split('Title:').slice(1).map(item => {
            const parts = item.split('Description:');
            return {
                title: parts[0] ? parts[0].trim() : 'No title found',
                description: parts[1] ? parts[1].trim() : 'No description found'
            };
        });
        return suggestions;

    } catch (error) {
        console.error('Gemini API Error (Related Work):', error.response ? error.response.data : error.message);
        return "Failed to generate related work suggestions due to a technical error.";
    }
}

// Handle production
if (process.env.NODE_ENV === 'production') {
    // Set static folder
    app.use(express.static(path.join(__dirname, 'public')));

    app.get('*', (req, res) => {
        res.sendFile(path.resolve(__dirname, 'public', 'index.html'));
    });
}

// Start the server
const server = app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
    console.error(`Error: ${err.message}`);
    // Close server & exit process
    server.close(() => process.exit(1));
});

