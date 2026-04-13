const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;
let model = null;

// Sanitize user input before inserting into AI prompts
const sanitizeForPrompt = (str) => {
  if (typeof str !== 'string') return '';
  // Remove control characters and limit length
  return str.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 2000);
};

const getModel = () => {
  // Re-check on every call if not yet initialized (allows adding key after server start)
  if (model) return model;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key' || apiKey.trim() === '') {
    return null;
  }

  genAI = new GoogleGenerativeAI(apiKey);
  model = genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  });
  return model;
};

/**
 * Ask a question about book content
 */
const askAboutBook = async (bookTitle, bookAuthor, pageContent, question) => {
  const ai = getModel();
  if (!ai) throw new Error('AI service not configured. Set GEMINI_API_KEY in .env');

  const prompt = `You are a helpful study assistant for the book "${bookTitle}" by ${bookAuthor}.

Context from the book (current page the student is reading):
"""
${pageContent || 'No specific page content provided.'}
"""

Student's question: ${question}

Instructions:
- Answer clearly and concisely in simple language
- If the question is about the book content, reference the context above
- If the question is general, answer based on your knowledge of the subject
- Use bullet points for complex explanations
- Include examples where helpful
- If you don't know, say so honestly
- Keep the answer under 300 words`;

  const result = await ai.generateContent(prompt);
  return result.response.text();
};

/**
 * Generate chapter/page summary
 */
const summarizePage = async (bookTitle, pageContent, pageNumber) => {
  const ai = getModel();
  if (!ai) throw new Error('AI service not configured');

  const prompt = `Summarize the following content from page ${pageNumber} of "${bookTitle}" in 3-5 key points. Use simple language suitable for college students.

Content:
"""
${pageContent}
"""

Format:
- Key Point 1do
- Key Point 2
- Key Point 3`;

  const result = await ai.generateContent(prompt);
  return result.response.text();
};

/**
 * Generate quiz questions from content
 */
const generateQuiz = async (bookTitle, pageContent, count = 5) => {
  const ai = getModel();
  if (!ai) throw new Error('AI service not configured');

  const prompt = `Generate ${count} multiple choice quiz questions from the following book content. This is from "${bookTitle}".

Content:
"""
${pageContent}
"""

Return ONLY valid JSON in this exact format (no markdown, no code blocks):
[
  {
    "question": "What is...?",
    "options": ["A) option1", "B) option2", "C) option3", "D) option4"],
    "correctAnswer": 0,
    "explanation": "Brief explanation why this is correct"
  }
]`;

  const result = await ai.generateContent(prompt);
  let text = result.response.text().trim();

  // Strip markdown code blocks if present
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

  try {
    return JSON.parse(text);
  } catch {
    return [{ question: 'Quiz generation failed. Try again.', options: [], correctAnswer: 0, explanation: '' }];
  }
};

/**
 * Generate flashcards from content
 */
const generateFlashcards = async (bookTitle, pageContent, count = 5) => {
  const ai = getModel();
  if (!ai) throw new Error('AI service not configured');

  const prompt = `Generate ${count} study flashcards from the following book content. This is from "${bookTitle}".

Content:
"""
${pageContent}
"""

Return ONLY valid JSON in this exact format (no markdown, no code blocks):
[
  {
    "front": "Question or term",
    "back": "Answer or definition"
  }
]`;

  const result = await ai.generateContent(prompt);
  let text = result.response.text().trim();
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

  try {
    return JSON.parse(text);
  } catch {
    return [{ front: 'Flashcard generation failed', back: 'Try again with different content' }];
  }
};

/**
 * Explain a concept simply
 */
const explainSimply = async (concept, bookTitle) => {
  const ai = getModel();
  if (!ai) throw new Error('AI service not configured');

  const prompt = `Explain "${concept}" from the book "${bookTitle}" in very simple language that a first-year college student would understand. Use analogies and real-world examples. Keep it under 200 words.`;

  const result = await ai.generateContent(prompt);
  return result.response.text();
};

/**
 * Translate page content to Hindi (keeping technical terms in English)
 */
const translateToHindi = async (pageContent, bookTitle) => {
  const ai = getModel();
  if (!ai) throw new Error('AI service not configured');

  const prompt = `Translate the following textbook content from "${bookTitle}" into Hindi.

Rules:
- Keep technical terms, formulas, code, and proper nouns in English
- Use Devanagari script for Hindi
- Keep the same structure and formatting
- Make it natural Hindi, not Google Translate style
- If content has headings, keep them as headings

Content:
"""
${pageContent}
"""`;

  const result = await ai.generateContent(prompt);
  return result.response.text();
};

/**
 * Define a word with context from the book
 */
const defineWord = async (word, bookTitle) => {
  const ai = getModel();
  if (!ai) throw new Error('AI service not configured');

  const safeWord = sanitizeForPrompt(word).slice(0, 100);
  const safeTitle = sanitizeForPrompt(bookTitle).slice(0, 200);

  const prompt = `Define the word "${safeWord}" in the context of the book "${safeTitle}".

Return ONLY valid JSON in this exact format (no markdown, no code blocks):
{
  "word": "${safeWord}",
  "phonetic": "phonetic transcription",
  "partOfSpeech": "noun/verb/adjective/etc",
  "definition": "clear definition in 1-2 sentences",
  "example": "example sentence using the word",
  "simpleExplanation": "explanation in very simple language for a student"
}`;

  const result = await ai.generateContent(prompt);
  let text = result.response.text().trim();
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

  try {
    return JSON.parse(text);
  } catch {
    return {
      word,
      phonetic: '',
      partOfSpeech: '',
      definition: text,
      example: '',
      simpleExplanation: '',
    };
  }
};

/**
 * Interpret a mood-based search query into structured filters
 */
const interpretMoodQuery = async (query, availableCategories) => {
  const ai = getModel();
  if (!ai) {
    return { keywords: [query], categories: [], mood: 'general' };
  }

  const safeQuery = sanitizeForPrompt(query).slice(0, 500);

  const prompt = `A user is searching for books with this query: "${safeQuery}"

Available categories on the platform: ${availableCategories.join(', ')}

Interpret the user's intent and return ONLY valid JSON (no markdown, no code blocks):
{
  "keywords": ["keyword1", "keyword2"],
  "categories": ["matching category from the list above"],
  "mood": "one word describing the mood: light, serious, academic, fun, inspiring, technical, creative"
}`;

  const result = await ai.generateContent(prompt);
  let text = result.response.text().trim();
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

  try {
    return JSON.parse(text);
  } catch {
    return { keywords: [query], categories: [], mood: 'general' };
  }
};

module.exports = { askAboutBook, summarizePage, generateQuiz, generateFlashcards, explainSimply, translateToHindi, defineWord, interpretMoodQuery };
