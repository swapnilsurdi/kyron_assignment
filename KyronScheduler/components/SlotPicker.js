import React, { useState, useRef, useCallback } from 'react';
import { FaCalendarAlt, FaClock, FaUserMd, FaChevronDown, FaChevronUp } from 'react-icons/fa';

const SlotPicker = ({ doctorName, specialty, slots, totalAvailable, onSelect, autoConfirmSeconds }) => {
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const autoTimerRef = useRef(null);

  const displaySlots = expanded ? slots : slots.slice(0, 4);

  const handleSelect = useCallback((slot) => {
    setSelectedSlot(slot.id);

    // Clear any existing auto-confirm timer
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);

    // Auto-confirm for voice mode
    if (autoConfirmSeconds && onSelect) {
      autoTimerRef.current = setTimeout(() => {
        onSelect(slot);
      }, autoConfirmSeconds * 1000);
    }
  }, [autoConfirmSeconds, onSelect]);

  const handleConfirm = useCallback(() => {
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    const slot = slots.find(s => s.id === selectedSlot);
    if (slot && onSelect) onSelect(slot);
  }, [slots, selectedSlot, onSelect]);

  // Group slots by date
  const groupedSlots = {};
  displaySlots.forEach(slot => {
    if (!groupedSlots[slot.shortDate]) {
      groupedSlots[slot.shortDate] = {
        label: slot.date,
        dayOfWeek: slot.dayOfWeek,
        slots: [],
      };
    }
    groupedSlots[slot.shortDate].slots.push(slot);
  });

  return (
    <div className="slot-picker glass-card">
      <div className="slot-picker-header">
        <div className="slot-doctor-info">
          <div className="doctor-avatar-sm">
            <FaUserMd />
          </div>
          <div>
            <h4>{doctorName}</h4>
            <span className="specialty-tag">{specialty}</span>
          </div>
        </div>
        <span className="slots-count">{totalAvailable} slots available</span>
      </div>

      <div className="slot-groups">
        {Object.entries(groupedSlots).map(([dateKey, group]) => (
          <div key={dateKey} className="slot-date-group">
            <div className="slot-date-label">
              <FaCalendarAlt />
              <span>{group.dayOfWeek}, {group.label.split(',').slice(0, 2).join(',')}</span>
            </div>
            <div className="slot-times">
              {group.slots.map(slot => (
                <button
                  key={slot.id}
                  className={`slot-time-btn ${selectedSlot === slot.id ? 'selected' : ''} ${!onSelect ? 'disabled' : ''}`}
                  onClick={() => onSelect && handleSelect(slot)}
                  disabled={!onSelect}
                  aria-label={`Select ${slot.time} on ${group.dayOfWeek}`}
                >
                  <FaClock />
                  <span>{slot.time}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {slots.length > 4 && (
        <button className="show-more-btn" onClick={() => setExpanded(!expanded)}>
          {expanded ? <><FaChevronUp /> Show fewer</> : <><FaChevronDown /> Show {slots.length - 4} more</>}
        </button>
      )}

      {selectedSlot && onSelect && (
        <div className="slot-confirm-bar">
          <button className="confirm-slot-btn" onClick={handleConfirm}>
            Confirm this time
          </button>
          {autoConfirmSeconds && (
            <span className="auto-confirm-note">Auto-confirming in {autoConfirmSeconds}s...</span>
          )}
        </div>
      )}
    </div>
  );
};

export default SlotPicker;
