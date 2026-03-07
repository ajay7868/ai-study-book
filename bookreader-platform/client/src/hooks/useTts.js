import { useState, useEffect, useRef, useCallback } from 'react';

const useTts = () => {
  const [voices, setVoices] = useState([]);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(-1);
  const utteranceRef = useRef(null);
  const sentencesRef = useRef([]);

  // Load available voices
  useEffect(() => {
    const loadVoices = () => {
      const available = speechSynthesis.getVoices();
      if (available.length > 0) {
        setVoices(available);
      }
    };

    loadVoices();
    speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => speechSynthesis.removeEventListener('voiceschanged', loadVoices);
  }, []);

  // Group voices by language
  const getGroupedVoices = useCallback(() => {
    const groups = {};
    for (const voice of voices) {
      const lang = voice.lang.split('-')[0];
      const langName = voice.lang;
      if (!groups[langName]) groups[langName] = [];
      groups[langName].push(voice);
    }
    return groups;
  }, [voices]);

  // Split text into sentences
  const splitSentences = (text) => {
    return text
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  };

  // Speak text with given voice/speed settings
  const speak = useCallback((text, { voiceURI = '', speed = 1.0, language = 'en-IN' } = {}) => {
    stop();

    const sentences = splitSentences(text);
    sentencesRef.current = sentences;

    if (sentences.length === 0) return;

    let sentenceIdx = 0;

    const speakNext = () => {
      if (sentenceIdx >= sentences.length) {
        setSpeaking(false);
        setCurrentSentenceIndex(-1);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(sentences[sentenceIdx]);
      utteranceRef.current = utterance;

      // Set voice
      if (voiceURI) {
        const matchedVoice = voices.find((v) => v.voiceURI === voiceURI);
        if (matchedVoice) utterance.voice = matchedVoice;
      }

      utterance.lang = language;
      utterance.rate = speed;

      setCurrentSentenceIndex(sentenceIdx);

      utterance.onend = () => {
        sentenceIdx++;
        speakNext();
      };

      utterance.onerror = () => {
        setSpeaking(false);
        setCurrentSentenceIndex(-1);
      };

      speechSynthesis.speak(utterance);
    };

    setSpeaking(true);
    setPaused(false);
    speakNext();
  }, [voices]);

  const pause = useCallback(() => {
    speechSynthesis.pause();
    setPaused(true);
  }, []);

  const resume = useCallback(() => {
    speechSynthesis.resume();
    setPaused(false);
  }, []);

  const stop = useCallback(() => {
    speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
    setCurrentSentenceIndex(-1);
    sentencesRef.current = [];
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      speechSynthesis.cancel();
    };
  }, []);

  return {
    voices,
    getGroupedVoices,
    speaking,
    paused,
    currentSentenceIndex,
    sentences: sentencesRef.current,
    speak,
    pause,
    resume,
    stop,
  };
};

export default useTts;
