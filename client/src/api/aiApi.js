import api from './axiosInstance';

export const askQuestion = (bookId, pageNumber, question) =>
  api.post('/ai/ask', { bookId, pageNumber, question });

export const summarizePage = (bookId, pageNumber) =>
  api.post('/ai/summarize', { bookId, pageNumber });

export const generateQuiz = (bookId, pageNumber, count = 5) =>
  api.post('/ai/quiz', { bookId, pageNumber, count });

export const submitQuizAnswers = (quizSessionId, answers) =>
  api.post('/ai/quiz/submit', { quizSessionId, answers });

export const generateFlashcards = (bookId, pageNumber, count = 5) =>
  api.post('/ai/flashcards', { bookId, pageNumber, count });

export const explainConcept = (bookId, concept) =>
  api.post('/ai/explain', { bookId, concept });

export const translatePage = (bookId, pageNumber, language = 'Hindi') =>
  api.post('/ai/translate', { bookId, pageNumber, language });

export const defineWord = (bookId, word) =>
  api.post('/ai/define', { bookId, word });

export const getPageText = (bookId, pageNumber) =>
  api.post('/ai/page-text', { bookId, pageNumber });

export const getAIUsage = () => api.get('/ai/usage');
