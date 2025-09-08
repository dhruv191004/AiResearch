const mongoose = require('mongoose');

const paperSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    authors: [{
        type: String,
        trim: true
    }],
    abstract: {
        type: String,
        required: true
    },
    keywords: [{
        type: String,
        trim: true
    }],
    publicationDate: {
        type: Date,
        default: Date.now
    },
    doi: {
        type: String,
        trim: true
    },
    pdfUrl: {
        type: String,
        trim: true
    },
    summary: {
        type: String
    },
    methodology: {
        type: String
    },
    relatedWork: [{
        type: String
    }],
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Create a text index for search functionality
paperSchema.index({
    title: 'text',
    abstract: 'text',
    'authors': 'text',
    'keywords': 'text'
});

module.exports = mongoose.model('Paper', paperSchema);
