import React from 'react';
import SlotPicker from './SlotPicker';
import AppointmentConfirmation from './AppointmentConfirmation';

const ChatMessage = ({ message, onSlotSelect, isLatest }) => {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  // Render text content
  const renderText = () => {
    const text = typeof message.content === 'string'
      ? message.content
      : message.content?.filter?.(b => b.type === 'text').map(b => b.text).join('') || '';

    if (!text) return null;

    return (
      <div className={`chat-bubble ${isUser ? 'user-bubble' : 'ai-bubble'} ${isSystem ? 'system-bubble' : ''}`}>
        {!isUser && !isSystem && (
          <div className="bubble-avatar">
            <div className="avatar-kyra">K</div>
          </div>
        )}
        <div className="bubble-content">
          {!isUser && !isSystem && <span className="bubble-sender">Kyra</span>}
          <p className="bubble-text">{text}</p>
        </div>
      </div>
    );
  };

  // Render tool result UI components
  const renderToolUI = () => {
    if (!message.toolResults) return null;

    return message.toolResults.map((tr, idx) => {
      if (tr.toolName === 'get_available_slots' && tr.result?.slots?.length > 0) {
        return (
          <SlotPicker
            key={idx}
            doctorName={tr.result.doctor_name}
            specialty={tr.result.specialty}
            slots={tr.result.slots}
            totalAvailable={tr.result.total_available}
            onSelect={isLatest ? onSlotSelect : null}
          />
        );
      }

      if (tr.toolName === 'confirm_booking' && tr.result?.success) {
        return (
          <AppointmentConfirmation
            key={idx}
            confirmation={tr.result}
          />
        );
      }

      return null;
    });
  };

  return (
    <div className={`chat-message ${isUser ? 'user-message' : 'ai-message'}`}>
      {renderText()}
      {renderToolUI()}
    </div>
  );
};

export default ChatMessage;
