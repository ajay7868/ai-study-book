const { GoogleGenerativeAI } = require('@google/generative-ai');
const ApiError = require('../utils/ApiError');

let genAI = null;
const modelCache = new Map();

const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 600;
const DEFAULT_MAX_DELAY_MS = 4000;

// Sanitize user input before inserting into AI prompts
const sanitizeForPrompt = (str) => {
  if (typeof str !== 'string') return '';
  // Remove control characters and limit length
  return str.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 2000);
};

const isPlaceholderKey = (value) => {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^(your_|change_me|placeholder|<.*>)/i.test(trimmed);
};

const getModel = (modelName = process.env.GEMINI_MODEL || DEFAULT_MODEL) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (isPlaceholderKey(apiKey)) {
    return null;
  }
  if (modelCache.has(modelName)) return modelCache.get(modelName);

  genAI = new GoogleGenerativeAI(apiKey);
  const createdModel = genAI.getGenerativeModel({ model: modelName });
  modelCache.set(modelName, createdModel);
  return createdModel;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
};

const getTransientRetryConfig = () => ({
  maxRetries: parsePositiveInt(process.env.GEMINI_RETRY_MAX_ATTEMPTS, DEFAULT_MAX_RETRIES),
  baseDelayMs: parsePositiveInt(process.env.GEMINI_RETRY_BASE_DELAY_MS, DEFAULT_BASE_DELAY_MS),
  maxDelayMs: parsePositiveInt(process.env.GEMINI_RETRY_MAX_DELAY_MS, DEFAULT_MAX_DELAY_MS),
});

const getErrorStatusCode = (err) => err?.statusCode || err?.status || err?.response?.status || null;

const isTransientAiError = (err) => {
  if (err?.isNotConfigured) return false;
  const statusCode = getErrorStatusCode(err);
  if (statusCode === 429 || statusCode === 503 || statusCode === 502 || statusCode === 504) return true;

  const message = String(err?.message || '').toLowerCase();
  return [
    'service unavailable',
    'high demand',
    'temporarily unavailable',
    'resource exhausted',
    'rate limit',
    'timeout',
    'timed out',
    'socket hang up',
    'econnreset',
    'etimedout',
    'eai_again',
    'enotfound',
  ].some((snippet) => message.includes(snippet));
};

const toAiNotConfiguredError = () => {
  const err = new ApiError(503, 'AI study assistant is not configured. Set GEMINI_API_KEY to enable AI features.');
  err.isNotConfigured = true;
  return err;
};

const toUserSafeAiUnavailableError = () => {
  const err = new ApiError(503, 'AI service is temporarily busy. Please try again in a moment.');
  err.isAiTransient = true;
  return err;
};

const generateFromModel = async (modelName, prompt) => {
  const ai = getModel(modelName);
  if (!ai) throw toAiNotConfiguredError();
  const result = await ai.generateContent(prompt);
  return result.response.text();
};

const getModelOrder = () => {
  const primaryModel = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL;
  const hasFallback = fallbackModel && fallbackModel !== primaryModel;
  return hasFallback ? [primaryModel, fallbackModel] : [primaryModel];
};

const generateWithResilience = async (prompt) => {
  const modelOrder = getModelOrder();
  const [primaryModel, fallbackModel] = modelOrder;

  let lastTransientError = null;

  try {
    return await generateFromModel(primaryModel, prompt);
  } catch (err) {
    if (!isTransientAiError(err)) throw err;
    lastTransientError = err;
  }

  if (fallbackModel) {
    try {
      return await generateFromModel(fallbackModel, prompt);
    } catch (err) {
      if (!isTransientAiError(err)) throw err;
      lastTransientError = err;
    }
  }

  const { maxRetries, baseDelayMs, maxDelayMs } = getTransientRetryConfig();
  const retryOrder = fallbackModel ? [fallbackModel, primaryModel] : [primaryModel];

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    const expDelay = Math.min(maxDelayMs, baseDelayMs * (2 ** (attempt - 1)));
    const jitter = Math.floor(Math.random() * Math.max(100, Math.floor(baseDelayMs / 2)));
    await sleep(expDelay + jitter);

    for (const modelName of retryOrder) {
      try {
        return await generateFromModel(modelName, prompt);
      } catch (err) {
        if (!isTransientAiError(err)) throw err;
        lastTransientError = err;
      }
    }
  }

  const unavailableError = toUserSafeAiUnavailableError();
  unavailableError.cause = lastTransientError;
  throw unavailableError;
};

/**
 * Ask a question about book content
 */
const askAboutBook = async (bookTitle, bookAuthor, pageContent, question) => {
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

  return generateWithResilience(prompt);
};

/**
 * Generate chapter/page summary
 */
const summarizePage = async (bookTitle, pageContent, pageNumber) => {
  const prompt = `Summarize the following content from page ${pageNumber} of "${bookTitle}" in 3-5 key points. Use simple language suitable for college students.

Content:
"""
${pageContent}
"""

Format:
- Key Point 1do
- Key Point 2
- Key Point 3`;

  return generateWithResilience(prompt);
};

/**
 * Generate quiz questions from content
 */
const generateQuiz = async (bookTitle, pageContent, count = 5) => {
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

  const textResponse = await generateWithResilience(prompt);
  let text = textResponse.trim();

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

  const textResponse = await generateWithResilience(prompt);
  let text = textResponse.trim();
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
  const prompt = `Explain "${concept}" from the book "${bookTitle}" in very simple language that a first-year college student would understand. Use analogies and real-world examples. Keep it under 200 words.`;
  return generateWithResilience(prompt);
};

/**
 * Translate page content to Hindi (keeping technical terms in English)
 */
const translateToHindi = async (pageContent, bookTitle, targetLanguage = 'Hindi') => {
  const prompt = `Translate the following textbook content from "${bookTitle}" into ${targetLanguage}.

Rules:
- Keep technical terms, formulas, code, and proper nouns in English
- Use the standard script for ${targetLanguage}
- Keep the same structure and formatting
- Make it natural ${targetLanguage}, not Google Translate style
- If content has headings, keep them as headings

Content:
"""
${pageContent}
"""`;

  return generateWithResilience(prompt);
};

/**
 * Define a word with context from the book
 */
const defineWord = async (word, bookTitle) => {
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

  const textResponse = await generateWithResilience(prompt);
  let text = textResponse.trim();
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
  const primaryAi = getModel();
  if (!primaryAi) {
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

  const textResponse = await generateWithResilience(prompt);
  let text = textResponse.trim();
  text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

  try {
    return JSON.parse(text);
  } catch {
    return { keywords: [query], categories: [], mood: 'general' };
  }
};

module.exports = { askAboutBook, summarizePage, generateQuiz, generateFlashcards, explainSimply, translateToHindi, defineWord, interpretMoodQuery };
