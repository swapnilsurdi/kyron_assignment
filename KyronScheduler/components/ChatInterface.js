import React, { useState, useRef, useEffect, useCallback } from 'react';
import { FaPaperPlane, FaPhoneAlt, FaRedo } from 'react-icons/fa';
import ChatMessage from './ChatMessage';
import VoiceCallPanel from './VoiceCallPanel';
import { sendMessage } from '../services/claudeService';

const WELCOME_MESSAGE = {
  role: 'assistant',
  content: "Hi there! I'm Kyra, your virtual assistant at Kyron Medical Group. I can help you schedule an appointment, check our office hours, or answer questions about our practice. How can I help you today?",
};

const ChatInterface = () => {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [patientInfo, setPatientInfo] = useState(null);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Build conversation history for Claude (excluding UI-only fields)
  const buildConversationHistory = useCallback(() => {
    return messages
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => ({
        role: m.role,
        content: typeof m.content === 'string'
          ? m.content
          : m.content?.filter(b => b.type === 'text').map(b => b.text).join('') || '',
      }));
  }, [messages]);

  // Shared send logic — accepts explicit message and current history to avoid stale closures
  const doSend = useCallback(async (userText, currentHistory) => {
    const userMessage = { role: 'user', content: userText };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);
    setError(null);

    try {
      const conversationHistory = [...currentHistory, userMessage];
      const toolResults = [];

      const result = await sendMessage(
        conversationHistory,
        null,
        null,
        (toolName, toolInput, toolResult) => {
          toolResults.push({ toolName, toolInput, result: toolResult });
          if (toolName === 'confirm_booking' && toolResult.success) {
            setPatientInfo({
              name: toolResult.details.patient,
              reason: toolResult.details.reason,
              phone: toolInput.patient_phone || null,
            });
          }
        },
        null
      );

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: result.text,
        toolResults: toolResults.length > 0 ? toolResults : undefined,
      }]);
    } catch (err) {
      console.error('Chat error:', err);
      setError(err.message);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I'm sorry, I'm having trouble connecting right now. Please try again in a moment.",
      }]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }, []);

  const handleSend = async () => {
    const text = inputValue.trim();
    if (!text || isLoading) return;

    setInputValue('');
    const history = buildConversationHistory();
    await doSend(text, history);
  };

  const handleSlotSelect = (slot) => {
    if (isLoading) return;
    const text = `I'd like to book the ${slot.time} slot on ${slot.dayOfWeek}, ${slot.date.split(',').slice(0, 2).join(',')}. [SLOT_ID: ${slot.id}]`;
    const history = buildConversationHistory();
    doSend(text, history);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleReset = () => {
    if (messages.length > 1 && !window.confirm('Start a new conversation? Your current chat will be cleared.')) {
      return;
    }
    setMessages([WELCOME_MESSAGE]);
    setPatientInfo(null);
    setError(null);
    setShowVoice(false);
  };

  return (
    <div className="chat-interface">
      {/* Chat Messages Area */}
      <div className="chat-messages">
        {messages.map((msg, idx) => (
          <ChatMessage
            key={idx}
            message={msg}
            onSlotSelect={handleSlotSelect}
            isLatest={idx === messages.length - 1}
          />
        ))}

        {isLoading && (
          <div className="chat-message ai-message">
            <div className="chat-bubble ai-bubble">
              <div className="bubble-avatar">
                <div className="avatar-kyra">K</div>
              </div>
              <div className="bubble-content">
                <span className="bubble-sender">Kyra</span>
                <div className="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="chat-error">
            <span>{error}</span>
            <button onClick={() => setError(null)}>Dismiss</button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Voice Call Panel */}
      <VoiceCallPanel
        chatHistory={buildConversationHistory()}
        patientInfo={patientInfo}
        onClose={() => setShowVoice(false)}
        isVisible={showVoice}
      />

      {/* Input Area */}
      <div className="chat-input-area">
        <div className="chat-input-container glass-input">
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            rows={1}
            disabled={isLoading}
            className="chat-input"
            aria-label="Chat message input"
          />
          <div className="input-actions">
            <button
              className="voice-toggle-btn"
              onClick={() => setShowVoice(!showVoice)}
              title="Switch to voice call"
              aria-label="Switch to voice call"
            >
              <FaPhoneAlt />
            </button>
            <button
              className="reset-btn"
              onClick={handleReset}
              title="Start new conversation"
              aria-label="Start new conversation"
            >
              <FaRedo />
            </button>
            <button
              className="send-btn"
              onClick={handleSend}
              disabled={!inputValue.trim() || isLoading}
              aria-label="Send message"
            >
              <FaPaperPlane />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;
