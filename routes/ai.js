const express = require('express');
const router = express.Router();
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Initialize Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

/**
 * POST /api/ai/generate-follow-up
 * Generates a context-specific follow-up question based on the complaint description.
 */
router.post('/generate-follow-up', async (req, res) => {
  const { complaint } = req.body;

  if (!complaint || complaint.trim().length < 10) {
    return res.status(400).json({
      success: false,
      message: 'Complaint description is too short to generate a follow-up.',
    });
  }

  try {
    const prompt = `
      You are a helpful customer support assistant for a Complaint Registration Platform.
      The user has submitted the following complaint:
      "${complaint}"

      Based on this complaint, generate ONE short, empathetic, and professional follow-up question to gather more specific details that would help resolve the issue. 
      Keep the question under 20 words.
      Do not include any other text, just the question.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();

    res.json({
      success: true,
      followUpQuestion: text,
    });
  } catch (error) {
    console.error('[AI Error]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate follow-up question.',
      error: error.message,
    });
  }
});

module.exports = router;
